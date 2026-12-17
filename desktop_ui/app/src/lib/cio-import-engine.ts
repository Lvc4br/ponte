import { normalize } from './cio-model.ts';

export type ImportCell = string | number | boolean | Date | null | undefined;
export type ImportMatrix = ImportCell[][];
export type DetectedTable = {
  id: string;
  sheetName: string;
  headerRow: number;
  startColumn: number;
  endColumn: number;
  endRow: number;
  headers: string[];
  rows: Array<Record<string, string | number | null>>;
  duplicateHeaders: string[];
};
export type ConsolidatedImport = {
  columns: string[];
  rows: Array<Record<string, string | number | null>>;
  tables: DetectedTable[];
  columnSources: Record<string, string[]>;
  warnings: string[];
};

const ENGINEERING_HEADERS = new Set([
  'obra', 'nomeobra', 'codigo', 'id', 'tipo', 'tipoponte', 'tipodeponte',
  'vao', 'vaom', 'vaolivre', 'largura', 'larguram', 'em', 'material',
  'volume', 'volumem3', 'area', 'aream2', 'comprimento', 'altura',
  'espessura', 'peso', 'massa', 'secao', 'elemento', 'data', 'af',
  'pap', 'paf', 'pf', 'hviga', 'laje', 'concreto', 'aco'
]);

const isEmpty = (value: ImportCell) =>
  value === null || value === undefined || String(value).trim() === '';

const headerKey = (value: unknown) =>
  normalize(String(value ?? '')).trim().replace(/[^a-z0-9]/g, '');

const displayValue = (value: ImportCell): string | number | null => {
  if (isEmpty(value)) return null;
  if (typeof value === 'number') return Number.isFinite(value) ? value : String(value);
  if (typeof value === 'boolean') return value ? 'Sim' : 'Não';
  if (value instanceof Date) return value.toLocaleDateString('pt-BR');
  return String(value).trim();
};

type HeaderCandidate = {
  row: number;
  start: number;
  end: number;
  headers: string[];
  score: number;
};

function contiguousGroups(row: ImportCell[]): Array<{ start: number; end: number }> {
  const groups: Array<{ start: number; end: number }> = [];
  let start = -1;
  for (let column = 0; column <= row.length; column++) {
    const filled = column < row.length && !isEmpty(row[column]);
    if (filled && start < 0) start = column;
    if (!filled && start >= 0) {
      groups.push({ start, end: column - 1 });
      start = -1;
    }
  }
  return groups;
}

function candidateFor(matrix: ImportMatrix, rowIndex: number, start: number, end: number): HeaderCandidate | null {
  const row = matrix[rowIndex] ?? [];
  const raw = row.slice(start, end + 1);
  const filled = raw.filter(value => !isEmpty(value));
  const stringHeaders = filled.filter(value => typeof value === 'string');
  const keys = stringHeaders.map(headerKey).filter(Boolean);
  if (keys.length < 2 || new Set(keys).size < 2) return null;

  const recognized = keys.filter(key => ENGINEERING_HEADERS.has(key)).length;
  const nextRows = matrix.slice(rowIndex + 1, rowIndex + 4);
  const dataEvidence = nextRows.reduce((score, next) => {
    const values = next.slice(start, end + 1);
    const populated = values.filter(value => !isEmpty(value)).length;
    const numeric = values.filter(value => typeof value === 'number').length;
    return score + (populated >= 2 ? 1 : 0) + (numeric > 0 ? 0.5 : 0);
  }, 0);
  const textRatio = stringHeaders.length / Math.max(filled.length, 1);
  const score = recognized * 5 + keys.length * 1.5 + dataEvidence + textRatio;
  if (dataEvidence === 0 || (recognized < 2 && (keys.length < 3 || dataEvidence < 1.5))) return null;

  return { row: rowIndex, start, end, headers: raw.map((value, index) => isEmpty(value) ? `Coluna ${start + index + 1}` : String(value).trim()), score };
}

function makeUniqueHeaders(headers: string[]): { headers: string[]; duplicates: string[] } {
  const counts = new Map<string, number>();
  const duplicates: string[] = [];
  const unique = headers.map((header, index) => {
    const key = headerKey(header) || `coluna${index + 1}`;
    const count = (counts.get(key) ?? 0) + 1;
    counts.set(key, count);
    if (count > 1) duplicates.push(header);
    return count === 1 ? header : `${header} (${count})`;
  });
  return { headers: unique, duplicates };
}

/**
 * Finds independent table blocks in a worksheet matrix.
 * Detection is deliberately conservative: uncertain rows are not silently
 * treated as headers. Blank columns allow multiple side-by-side tables.
 */
export function detectWorksheetTables(sheetName: string, matrix: ImportMatrix): DetectedTable[] {
  const candidates: HeaderCandidate[] = [];
  matrix.forEach((row, rowIndex) => {
    for (const group of contiguousGroups(row)) {
      // Repeated header labels inside one uninterrupted range are a strong
      // signal of adjacent tables that have no blank separator column.
      const seen = new Map<string, number>();
      const boundaries: number[] = [];
      for (let column = group.start; column <= group.end; column++) {
        const key = headerKey(row[column]);
        if (!key) continue;
        if (seen.has(key) && ['obra', 'nomeobra', 'codigo', 'id'].includes(key)) boundaries.push(column);
        else seen.set(key, column);
      }
      const segments: Array<{ start: number; end: number }> = [];
      let segmentStart = group.start;
      for (const boundary of boundaries) {
        if (boundary - segmentStart >= 2) {
          segments.push({ start: segmentStart, end: boundary - 1 });
          segmentStart = boundary;
        }
      }
      if (group.end - segmentStart >= 1) segments.push({ start: segmentStart, end: group.end });
      const ranges = segments.length > 1 ? segments : [group];
      for (const range of ranges) {
        const candidate = candidateFor(matrix, rowIndex, range.start, range.end);
        if (candidate) candidates.push(candidate);
      }
    }
  });

  const selected: HeaderCandidate[] = [];
  for (const candidate of candidates.sort((a, b) => a.row - b.row || a.start - b.start || b.score - a.score)) {
    const overlaps = selected.some(item =>
      item.row === candidate.row && candidate.start <= item.end && candidate.end >= item.start
    );
    if (!overlaps) selected.push(candidate);
  }

  return selected.map((candidate, index) => {
    const nextHeader = selected
      .filter(other => other.start <= candidate.end && other.end >= candidate.start && other.row > candidate.row)
      .sort((a, b) => a.row - b.row)[0];
    let endRow = nextHeader ? nextHeader.row - 1 : matrix.length - 1;

    // A fully blank row ends this table block. This also prevents unrelated
    // content far below a table from being absorbed into its records.
    for (let row = candidate.row + 1; row <= endRow; row++) {
      const values = (matrix[row] ?? []).slice(candidate.start, candidate.end + 1);
      if (values.every(isEmpty)) { endRow = row - 1; break; }
    }

    const unique = makeUniqueHeaders(candidate.headers);
    const rows = matrix.slice(candidate.row + 1, endRow + 1)
      .filter(row => row.slice(candidate.start, candidate.end + 1).some(value => !isEmpty(value)))
      .map(row => Object.fromEntries(unique.headers.map((header, offset) => [
        header,
        displayValue(row[candidate.start + offset])
      ])));

    return {
      id: `${sheetName}:${candidate.row + 1}:${candidate.start + 1}:${index + 1}`,
      sheetName,
      headerRow: candidate.row,
      startColumn: candidate.start,
      endColumn: candidate.end,
      endRow,
      headers: unique.headers,
      rows,
      duplicateHeaders: unique.duplicates
    };
  }).filter(table => table.rows.length > 0);
}

export function detectWorkbookTables(
  sheets: Array<{ name: string; matrix: ImportMatrix }>
): DetectedTable[] {
  return sheets.flatMap(sheet => detectWorksheetTables(sheet.name, sheet.matrix));
}

/**
 * Keeps every non-empty cell outside the rectangles already recognized as
 * tables. Unknown layouts are imported as sheet-specific raw columns instead
 * of being rejected or silently discarded.
 */
export function preserveUnclassifiedWorksheetContent(
  sheetName: string,
  matrix: ImportMatrix,
  detectedTables: DetectedTable[]
): DetectedTable[] {
  const width = matrix.reduce((max, row) => Math.max(max, row.length), 0);
  if (!width || !matrix.length) return [];
  const residualRows: Array<Record<string, string | number | null>> = [];
  const headers = Array.from({ length: width }, (_, index) =>
    `${sheetName} - Coluna ${String.fromCharCode(65 + (index % 26))}${index >= 26 ? Math.floor(index / 26) : ''}`
  );
  matrix.forEach((sourceRow, rowIndex) => {
    const values: Record<string, string | number | null> = {};
    let hasResidual = false;
    for (let column = 0; column < width; column++) {
      const covered = detectedTables.some(table =>
        rowIndex >= table.headerRow && rowIndex <= table.endRow &&
        column >= table.startColumn && column <= table.endColumn
      );
      const value = sourceRow[column];
      if (!covered && !isEmpty(value)) {
        values[headers[column]!] = displayValue(value);
        hasResidual = true;
      } else {
        values[headers[column]!] = null;
      }
    }
    if (hasResidual) residualRows.push(values);
  });
  if (!residualRows.length) return [];
  return [{
    id: `${sheetName}:conteudo-nao-classificado`,
    sheetName,
    headerRow: -1,
    startColumn: 0,
    endColumn: width - 1,
    endRow: matrix.length - 1,
    headers,
    rows: residualRows,
    duplicateHeaders: []
  }];
}

/**
 * Exact normalized header matches are consolidated automatically.
 * Similar-looking names are never merged here; callers can request review.
 */
export function consolidateDetectedTables(tables: DetectedTable[]): ConsolidatedImport {
  const columns: string[] = [];
  const keyToColumn = new Map<string, string>();
  const columnSources: Record<string, string[]> = {};
  const warnings: string[] = [];

  for (const table of tables) {
    if (table.duplicateHeaders.length) {
      warnings.push(`${table.sheetName}: cabeçalhos duplicados: ${table.duplicateHeaders.join(', ')}.`);
    }
    for (const header of table.headers) {
      const key = headerKey(header);
      if (!key) continue;
      let canonical = keyToColumn.get(key);
      if (!canonical) {
        canonical = header;
        keyToColumn.set(key, canonical);
        columns.push(canonical);
        columnSources[canonical] = [];
      }
      if (!columnSources[canonical]!.includes(table.sheetName)) columnSources[canonical]!.push(table.sheetName);
    }
  }

  const rows = tables.flatMap(table => table.rows.map(sourceRow => {
    const row: Record<string, string | number | null> = Object.fromEntries(columns.map(column => [column, null]));
    for (const header of table.headers) {
      const canonical = keyToColumn.get(headerKey(header));
      if (!canonical) continue;
      row[canonical] = sourceRow[header] ?? null;
    }
    // Provenance is retained for traceability and can be hidden by the grid.
    row['__source_sheet'] = table.sheetName;
    row['__source_table'] = table.id;
    return row;
  }));

  return { columns, rows, tables, columnSources, warnings };
}

export function suggestHeaderMatches(headers: string[]): Array<{ left: string; right: string; reason: string }> {
  const suggestions: Array<{ left: string; right: string; reason: string }> = [];
  const seen = new Set<string>();
  for (let i = 0; i < headers.length; i++) {
    for (let j = i + 1; j < headers.length; j++) {
      const left = headers[i]!;
      const right = headers[j]!;
      const a = headerKey(left);
      const b = headerKey(right);
      if (!a || !b || a === b) continue;
      const pair = [a, b].sort().join('|');
      if (seen.has(pair)) continue;
      seen.add(pair);
      const related = a.includes(b) || b.includes(a) || (a.length > 3 && b.length > 3 && a.slice(0, 4) === b.slice(0, 4));
      if (related) suggestions.push({ left, right, reason: 'Nomes semelhantes; confirmar antes de unificar.' });
    }
  }
  return suggestions;
}
