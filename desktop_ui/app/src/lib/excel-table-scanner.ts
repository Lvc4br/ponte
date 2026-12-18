export type MatrixCell = string | number | boolean | Date | null | undefined;
export type MatrixRow = readonly MatrixCell[];
export type HeaderState = "confirmed" | "probable" | "ambiguous";

export interface ScannedRecord {
  values: Record<string, MatrixCell>;
  sourceRow: number;
}
export interface ScannedTable {
  id: string;
  headerRow: number;
  startColumn: number;
  endColumn: number;
  headers: string[];
  records: ScannedRecord[];
  state: HeaderState;
  evidence: string[];
  repeatedHeaderRows: number[];
}
export interface ScanResult {
  tables: ScannedTable[];
  unclassifiedRows: number[];
  warnings: string[];
  ambiguousRegions: number;
}
export interface ConsolidatedTable {
  headers: string[];
  rows: Array<Record<string, MatrixCell>>;
  sourceTables: string[];
  sourceRows: Array<{ tableId: string; row: number }>;
}
export interface ConsolidationResult {
  ok: boolean;
  table?: ConsolidatedTable;
  reason?: string;
}

const EMPTY = (value: MatrixCell): boolean =>
  value === null || value === undefined || (typeof value === "string" && value.trim() === "");
const text = (value: MatrixCell): string => value instanceof Date ? value.toISOString() : String(value ?? "").trim();
const isNumericText = (value: string): boolean => {
  if (!value.trim()) return false;
  const clean = value.trim().replace(/\s/g, "");
  const parsed = clean.includes(",") ? clean.replace(/\./g, "").replace(",", ".") : clean;
  return Number.isFinite(Number(parsed));
};

export function normalizeHeader(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR").replace(/[^a-z0-9]+/g, "");
}

const ALIASES: Record<string, string> = {
  larg: "largura", largm: "largura", width: "largura", widthm: "largura",
  alt: "altura", altm: "altura", height: "altura", heightm: "altura",
  vao: "vao", vaom: "vao", vaolivre: "vao", vaolivrem: "vao", span: "vao", spanm: "vao",
  compr: "comprimento", comprm: "comprimento", length: "comprimento", lengthm: "comprimento",
  cod: "codigo", codigoelemento: "codigo", codigo: "codigo",
  material: "material", elemento: "elemento", peso: "peso", pesokg: "peso",
  area: "area", aream2: "area", volume: "volume", volumem3: "volume",
  espessura: "espessura", diametro: "diametro", secao: "secao",
  servicosdiretos: "servicosdiretos", mo: "maoobra", maoobra: "maoobra", maodeobra: "maoobra",
  desenho: "desenho", despesa: "despesa", quantidade: "quantidade", qtd: "quantidade",
  unidade: "unidade", valor: "valor", preco: "preco", taxa: "taxa",
  em: "em", af: "af", pap: "pap", paf: "paf", pf: "pf"
};

function normalizeUnit(value: string): string {
  return value.toLocaleLowerCase("pt-BR").replace(/²/g, "2").replace(/³/g, "3").replace(/\s+/g, "");
}

const EXPLICIT_UNITS: Record<string, string> = {
  largm: "m", widthm: "m", altm: "m", heightm: "m",
  vaom: "m", vaolivrem: "m", spanm: "m", comprm: "m", lengthm: "m",
  aream2: "m2", volumem3: "m3", pesokg: "kg"
};

function semanticKey(header: string): { key: string; unit: string } {
  const raw = header.trim();
  const bracketUnit = raw.match(/[([]\s*([^\])]+)\s*[)\]]\s*$/);
  const suffixUnit = bracketUnit ? null : raw.match(/[\s_-]+(m²|m³|m2|m3|cm|mm|kg|kn|mpa|m|t)$/i);
  const unit = bracketUnit
    ? normalizeUnit(bracketUnit[1] ?? "")
    : suffixUnit
      ? normalizeUnit(suffixUnit[1] ?? "")
      : EXPLICIT_UNITS[normalizeHeader(raw)] ?? "";
  const label = bracketUnit
    ? raw.slice(0, bracketUnit.index).trim()
    : suffixUnit
      ? raw.slice(0, suffixUnit.index).trim()
      : raw;
  const normalized = normalizeHeader(label);
  const rawNormalized = normalizeHeader(raw);
  return { key: ALIASES[normalized] ?? ALIASES[rawNormalized] ?? normalized, unit };
}
function rowHasData(row: MatrixRow): boolean {
  return row.some(value => !EMPTY(value));
}
function contiguousColumnBands(matrix: readonly MatrixRow[]): Array<[number, number]> {
  let width = 0;
  for (const row of matrix) if (row.length > width) width = row.length;
  const active = Array.from({ length: width }, (_, column) => matrix.some(row => !EMPTY(row[column])));
  const bands: Array<[number, number]> = [];
  let start = -1;
  for (let column = 0; column < width; column++) {
    if (active[column] && start < 0) start = column;
    if ((!active[column] || column === width - 1) && start >= 0) {
      bands.push([start, active[column] && column === width - 1 ? column : column - 1]);
      start = -1;
    }
  }
  return bands;
}

interface HeaderCandidate {
  row: number;
  headers: string[];
  columns: number[];
  state: HeaderState;
  evidence: string[];
}

function splitAdjacentBands(matrix: readonly MatrixRow[], bands: Array<[number, number]>): Array<[number, number]> {
  const anchorKeys = new Set(["obra", "nomeobra", "codigo", "id", "elemento"]);
  const result: Array<[number, number]> = [];
  for (const [bandStart, bandEnd] of bands) {
    let split: number[] | null = null;
    for (let rowIndex = 0; rowIndex < matrix.length - 1 && !split; rowIndex++) {
      const row = matrix[rowIndex] ?? [];
      const positions = new Map<string, number[]>();
      for (let column = bandStart; column <= bandEnd; column++) {
        const key = normalizeHeader(text(row[column]));
        if (!anchorKeys.has(key)) continue;
        const list = positions.get(key) ?? [];
        list.push(column);
        positions.set(key, list);
      }
      const boundaries = [...positions.values()].flatMap(columns => columns.slice(1));
      if (!boundaries.length) continue;
      const candidateBounds = [...new Set(boundaries)].sort((a, b) => a - b);
      const edges = [bandStart, ...candidateBounds, bandEnd + 1];
      const segments: Array<[number, number]> = [];
      for (let index = 0; index < edges.length - 1; index++) {
        const start = edges[index]!;
        const end = edges[index + 1]! - 1;
        if (end - start < 1) { segments.length = 0; break; }
        const headers = Array.from({ length: end - start + 1 }, (_, offset) => row[start + offset])
          .filter(value => !EMPTY(value));
        if (headers.length < 2 || headers.some(value => typeof value !== "string")) {
          segments.length = 0;
          break;
        }
        const nextRows = matrix.slice(rowIndex + 1, Math.min(matrix.length, rowIndex + 4));
        const hasDataSupport = nextRows.some(next => {
          let occupied = 0;
          for (let column = start; column <= end; column++) if (!EMPTY(next[column])) occupied++;
          return occupied >= 2;
        });
        if (!hasDataSupport) { segments.length = 0; break; }
        segments.push([start, end]);
      }
      if (segments.length > 1) split = segments.flatMap(segment => segment);
    }
    if (split) {
      for (let index = 0; index < split.length; index += 2) {
        result.push([split[index]!, split[index + 1]!]);
      }
    } else {
      result.push([bandStart, bandEnd]);
    }
  }
  return result;
}
function detectHeaderCandidates(matrix: readonly MatrixRow[], startColumn: number, endColumn: number): HeaderCandidate[] {
  const candidates: HeaderCandidate[] = [];
  for (let rowIndex = 0; rowIndex < matrix.length - 1; rowIndex++) {
    const row = matrix[rowIndex] ?? [];
    const columns: number[] = [];
    const headers: string[] = [];
    for (let column = startColumn; column <= endColumn; column++) {
      const value = row[column];
      if (!EMPTY(value)) {
        columns.push(column);
        headers.push(text(value));
      }
    }
    if (headers.length < 2) continue;
    const normalized = headers.map(normalizeHeader);
    if (normalized.some(value => !value) || new Set(normalized).size !== normalized.length) continue;
    const textCount = headers.filter((header, index) =>
      !isNumericText(header) && typeof row[columns[index]!] !== "boolean"
    ).length;
    if (textCount < 2) continue;

    const knownCount = headers.filter(header => {
      const key = semanticKey(header).key;
      return Object.values(ALIASES).includes(key);
    }).length;
    let continuity = 0;
    let typeContrast = false;
    for (let lookahead = rowIndex + 1; lookahead < Math.min(matrix.length, rowIndex + 4); lookahead++) {
      const next = matrix[lookahead] ?? [];
      if (!rowHasData(next)) continue;
      const occupied = columns.filter(column => !EMPTY(next[column]));
      if (occupied.length >= Math.max(2, Math.ceil(columns.length * 0.6))) {
        continuity++;
        for (const column of columns) {
          const headerValue = row[column];
          const dataValue = next[column];
          if (EMPTY(dataValue)) continue;
          if (typeof headerValue === "string" &&
            (typeof dataValue === "number" || typeof dataValue === "boolean" ||
             dataValue instanceof Date || (typeof dataValue === "string" && isNumericText(dataValue)))) {
            typeContrast = true;
          }
        }
      }
      if (continuity >= 2) break;
    }
    if (!continuity) continue;

    const shortHeaderRatio = normalized.filter(value => value.length === 1).length / normalized.length;
    const state: HeaderState = shortHeaderRatio >= 0.5
      ? "ambiguous"
      : knownCount >= 2 || (knownCount >= 1 && continuity >= 2)
        ? "confirmed"
        : knownCount >= 1 || (typeContrast && continuity >= 2)
          ? "probable"
          : "ambiguous";
    const evidence = [
      headers.length + " cabeçalho(s) não vazio(s)",
      continuity + " linha(s) com continuidade tabular"
    ];
    if (knownCount) evidence.push(knownCount + " campo(s) reconhecido(s) no dicionário técnico");
    if (typeContrast) evidence.push("tipos dos valores compatíveis com campos tabulares");
    candidates.push({ row: rowIndex, headers, columns, state, evidence });
  }
  return candidates;
}
function sameHeader(a: string[], b: string[]): boolean {
  const left = a.map(normalizeHeader);
  const right = b.map(normalizeHeader);
  return left.length === right.length && left.every((value, index) => value === right[index]);
}

export function scanEngineeringTables(matrix: readonly MatrixRow[]): ScanResult {
  const warnings: string[] = [];
  const tables: ScannedTable[] = [];
  const unclassifiedRows = new Set<number>();
  const accountedCells = new Set<string>();
  let ambiguousRegions = 0;
  if (!matrix.length || !matrix.some(rowHasData)) {
    return { tables, unclassifiedRows: [], warnings: ["Nenhum conteúdo tabular foi encontrado."], ambiguousRegions: 0 };
  }

  for (const [startColumn, endColumn] of splitAdjacentBands(matrix, contiguousColumnBands(matrix))) {
    const candidates = detectHeaderCandidates(matrix, startColumn, endColumn);
    const accepted = candidates.filter(candidate => candidate.state !== "ambiguous");
    const ambiguous = candidates.filter(candidate => candidate.state === "ambiguous");
    for (const candidate of ambiguous) {
      unclassifiedRows.add(candidate.row);
      ambiguousRegions++;
    }
    if (ambiguous.length) warnings.push("Há uma região com aparência tabular, mas os cabeçalhos não puderam ser reconhecidos com segurança.");
    if (!accepted.length) continue;

    const uniqueAccepted: HeaderCandidate[] = [];
    const repeatedByHeaderRow = new Map<number, number[]>();
    for (const candidate of accepted) {
      const previous = uniqueAccepted[uniqueAccepted.length - 1];
      const hasBlankSeparator = previous
        ? matrix.slice(previous.row + 1, candidate.row).some(row => !rowHasData(row))
        : false;
      if (previous && sameHeader(previous.headers, candidate.headers) && !hasBlankSeparator) {
        const repeated = repeatedByHeaderRow.get(previous.row) ?? [];
        repeated.push(candidate.row);
        repeatedByHeaderRow.set(previous.row, repeated);
      } else {
        uniqueAccepted.push(candidate);
      }
    }

    for (let index = 0; index < uniqueAccepted.length; index++) {
      const candidate = uniqueAccepted[index]!;
      const next = uniqueAccepted[index + 1];
      const endRow = next ? next.row - 1 : matrix.length - 1;
      const repeatedHeaderRows = [...(repeatedByHeaderRow.get(candidate.row) ?? [])];
      for (const column of candidate.columns) accountedCells.add(candidate.row + ":" + column);
      for (const repeatedRow of repeatedHeaderRows) {
        for (const column of candidate.columns) accountedCells.add(repeatedRow + ":" + column);
      }
      const records: ScannedRecord[] = [];
      const evidence = [...candidate.evidence];
      for (let rowIndex = candidate.row + 1; rowIndex <= endRow; rowIndex++) {
        const row = matrix[rowIndex] ?? [];
        if (!rowHasData(row)) continue;
        const rowValues = candidate.columns.map(column => row[column]);
        const filled = rowValues.filter(value => !EMPTY(value)).length;
        const rowHeaders = candidate.columns.map(column => text(row[column]));
        if (filled >= 2 && sameHeader(candidate.headers, rowHeaders)) {
          if (!repeatedHeaderRows.includes(rowIndex)) repeatedHeaderRows.push(rowIndex);
          for (const column of candidate.columns) accountedCells.add(rowIndex + ":" + column);
          continue;
        }
        const occupiedInBand = Array.from({ length: endColumn - startColumn + 1 }, (_, offset) => startColumn + offset)
          .filter(column => !EMPTY(row[column]));
        const hasUnmappedValues = occupiedInBand.some(column => !candidate.columns.includes(column));
        if (filled >= Math.max(2, Math.ceil(candidate.columns.length * 0.5))) {
          const values: Record<string, MatrixCell> = {};
          candidate.headers.forEach((header, columnIndex) => {
            const value = row[candidate.columns[columnIndex]!];
            values[header] = EMPTY(value) ? null : value;
          });
          records.push({ values, sourceRow: rowIndex });
          for (const column of candidate.columns) accountedCells.add(rowIndex + ":" + column);
          if (hasUnmappedValues) unclassifiedRows.add(rowIndex);
        } else {
          unclassifiedRows.add(rowIndex);
        }
      }
      if (repeatedHeaderRows.length) evidence.push(repeatedHeaderRows.length + " cabeçalho(s) repetido(s) reconhecido(s)");
      if (!records.length) {
        warnings.push("A região iniciada na linha " + (candidate.row + 1) + " não apresentou registros suficientes.");
        continue;
      }
      tables.push({
        id: "table-r" + (candidate.row + 1) + "-c" + (startColumn + 1),
        headerRow: candidate.row,
        startColumn,
        endColumn,
        headers: candidate.headers,
        records,
        state: candidate.state,
        evidence,
        repeatedHeaderRows
      });
    }
  }
  // Não permitir que conteúdo não vazio fora das tabelas reconhecidas desapareça
  // silenciosamente durante a importação. A primeira versão exige revisão desses trechos.
  matrix.forEach((row, rowIndex) => {
    row.forEach((value, columnIndex) => {
      if (!EMPTY(value) && !accountedCells.has(rowIndex + ":" + columnIndex)) {
        unclassifiedRows.add(rowIndex);
      }
    });
  });
  if (!tables.length && !warnings.length) warnings.push("Não foi possível confirmar uma tabela de engenharia nesta região.");
  return { tables, unclassifiedRows: [...unclassifiedRows].sort((a, b) => a - b), warnings, ambiguousRegions };
}

function compatibleHeaders(a: ScannedTable, b: ScannedTable): { ok: boolean; mapping: Map<string, string>; reason?: string } {
  const aKeys = a.headers.map(header => ({ header, ...semanticKey(header) }));
  const bKeys = b.headers.map(header => ({ header, ...semanticKey(header) }));
  if (new Set(aKeys.map(item => item.key)).size !== aKeys.length ||
      new Set(bKeys.map(item => item.key)).size !== bKeys.length) {
    return { ok: false, mapping: new Map(), reason: "Uma tabela possui cabeçalhos repetidos ou equivalentes dentro da mesma estrutura." };
  }
  const bByKey = new Map(bKeys.map(item => [item.key, item]));
  const mapping = new Map<string, string>();
  let matches = 0;
  for (const item of aKeys) {
    const match = bByKey.get(item.key);
    if (!match) continue;
    if (item.unit !== match.unit) {
      return { ok: false, mapping, reason: "Unidades ausentes ou diferentes no campo " + item.header + "." };
    }
    mapping.set(match.header, item.header);
    matches++;
  }
  const requiredMatches = Math.max(2, Math.ceil(Math.min(a.headers.length, b.headers.length) * 0.6));
  if (matches < requiredMatches) {
    return { ok: false, mapping, reason: "As tabelas não compartilham campos equivalentes suficientes." };
  }
  if ([...aKeys, ...bKeys].some(item => item.key.length === 1)) {
    return { ok: false, mapping, reason: "Há cabeçalho de uma letra que pode ter mais de um significado." };
  }
  return { ok: true, mapping };
}

export function consolidateCompatibleTables(tables: ScannedTable[]): ConsolidationResult {
  if (!tables.length) return { ok: false, reason: "Nenhuma tabela identificada." };
  if (tables.some(table => table.state === "ambiguous")) {
    return { ok: false, reason: "Existe uma região ambígua; a consolidação automática foi bloqueada." };
  }
  if (tables.length === 1) {
    const table = tables[0]!;
    return {
      ok: true,
      table: {
        headers: [...table.headers],
        rows: table.records.map(record => ({ ...record.values })),
        sourceTables: [table.id],
        sourceRows: table.records.map(record => ({ tableId: table.id, row: record.sourceRow }))
      }
    };
  }

  const base = tables[0]!;
  const mappings = new Map<string, Map<string, string>>([
    [base.id, new Map(base.headers.map(header => [header, header]))]
  ]);
  for (const table of tables.slice(1)) {
    const compatibility = compatibleHeaders(base, table);
    if (!compatibility.ok) return { ok: false, reason: compatibility.reason ?? "Tabelas incompatíveis." };
    mappings.set(table.id, compatibility.mapping);
  }

  const headers = [...base.headers];
  for (const table of tables.slice(1)) {
    const mapping = mappings.get(table.id)!;
    for (const header of table.headers) {
      const target = mapping.get(header);
      if (!target && !headers.includes(header)) headers.push(header);
    }
  }

  const rows: Array<Record<string, MatrixCell>> = [];
  const sourceRows: Array<{ tableId: string; row: number }> = [];
  for (const table of tables) {
    const mapping = mappings.get(table.id)!;
    for (const record of table.records) {
      const merged: Record<string, MatrixCell> = Object.fromEntries(headers.map(header => [header, null]));
      for (const [sourceHeader, value] of Object.entries(record.values)) {
        merged[mapping.get(sourceHeader) ?? sourceHeader] = value;
      }
      rows.push(merged);
      sourceRows.push({ tableId: table.id, row: record.sourceRow });
    }
  }
  return { ok: true, table: { headers, rows, sourceTables: tables.map(table => table.id), sourceRows } };
}
