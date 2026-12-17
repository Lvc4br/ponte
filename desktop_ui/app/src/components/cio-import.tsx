import { useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import { useNavigate } from '@tanstack/react-router';
import { Upload, FileSpreadsheet, CircleCheck, Database, ArrowUpRight, X } from 'lucide-react';
import { toast } from 'sonner';
import { useDemo } from './cio-context';
import { Button, Badge, PageHeading, Modal } from './cio-ui';
import { collections, normalize, type RecordRow, type EngineeringTable, type EngineeringColumn } from '@/lib/cio-model';
import { detectWorkbookTables, preserveUnclassifiedWorksheetContent, consolidateDetectedTables, suggestHeaderMatches, type ImportMatrix } from '@/lib/cio-import-engine';

function convertCell(value: unknown): string | number {
  if (typeof value === 'number') return Number.isFinite(value) ? value : String(value);
  if (typeof value === 'boolean') return value ? 'Sim' : 'Não';
  if (value instanceof Date) return value.toLocaleDateString('pt-BR');
  return String(value ?? '').trim();
}
function canonicalField(fields: string[], aliases: RegExp) {
  return fields.find(field => aliases.test(normalize(field).replace(/[^a-z0-9]/g, ''))) ?? '';
}
function inferType(values: unknown[]): EngineeringColumn['data_type'] {
  const filled = values.filter(value => value !== '' && value !== null && value !== undefined);
  if (filled.length && filled.every(value => typeof value === 'number')) return 'decimal';
  if (filled.length && filled.every(value => typeof value === 'boolean')) return 'boolean';
  return 'text';
}
export function ImportPage() {
  const demo = useDemo();
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [file, setFile] = useState('');
  const [tableName, setTableName] = useState('');
  const [rows, setRows] = useState<RecordRow[]>([]);
  const [columns, setColumns] = useState<EngineeringColumn[]>([]);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [imported, setImported] = useState<EngineeringTable | null>(null);
  const [detectedTableCount, setDetectedTableCount] = useState(1);
  const [importWarnings, setImportWarnings] = useState<string[]>([]);
  const [importSummary, setImportSummary] = useState({
    identifiedCells: 0, unclassifiedCells: 0, tablesFound: 0,
    sheetsRead: 0, mergedRanges: 0, unclassifiedBlocks: 0
  });

  const choose = async (source: File) => {
    if (!/\.(csv|xlsx)$/i.test(source.name)) { toast.error('Escolha um arquivo CSV ou XLSX.'); return; }
    try {
      const workbook = XLSX.read(await source.arrayBuffer(), { type: 'array', cellDates: true });
      if (/\.xlsx$/i.test(source.name)) {
        const sheets = workbook.SheetNames.map(name => ({
          name,
          matrix: XLSX.utils.sheet_to_json<unknown[]>(workbook.Sheets[name]!, {
            header: 1, defval: '', blankrows: true, raw: true
          }) as unknown as ImportMatrix
        }));
        const isFilled = (value: unknown) => value !== null && value !== undefined && String(value).trim() !== '';
        const detected = detectWorkbookTables(sheets);
        const totalFilledCells = sheets.reduce((total, sheet) =>
          total + sheet.matrix.reduce((count, row) => count + row.filter(isFilled).length, 0), 0);
        const identifiedCells = sheets.reduce((total, sheet) => total + sheet.matrix.reduce((count, row, rowIndex) =>
          count + row.filter((value, columnIndex) => isFilled(value) && detected.some(table =>
            table.sheetName === sheet.name && rowIndex >= table.headerRow && rowIndex <= table.endRow &&
            columnIndex >= table.startColumn && columnIndex <= table.endColumn
          )).length, 0), 0);
        const mergedRanges = workbook.SheetNames.reduce((total, name) =>
          total + (workbook.Sheets[name]?.['!merges']?.length ?? 0), 0);
        const completeTables = sheets.flatMap(sheet => {
          const recognized = detected.filter(table => table.sheetName === sheet.name);
          return [
            ...recognized,
            ...preserveUnclassifiedWorksheetContent(sheet.name, sheet.matrix, recognized)
          ];
        });
        const consolidated = consolidateDetectedTables(completeTables);
        const allHeaders = consolidated.columns;
        const suggestions = suggestHeaderMatches(allHeaders);
        const warnings = [
          ...consolidated.warnings,
          ...completeTables.filter(table => table.id.endsWith(':conteudo-nao-classificado'))
            .map(table => `${table.sheetName}: conteúdo sem estrutura reconhecida preservado em colunas genéricas.`),
          ...suggestions.map(item => `Possível equivalência entre "${item.left}" e "${item.right}". Confirme antes de unificar.`)
        ];
        const findField = (aliases: string[]) => allHeaders.find(field => aliases.includes(normalize(field).replace(/[^a-z0-9]/g, '')));
        const bridgeType = findField(['tipoponte', 'tipodeponte', 'ponte', 'tipoobra', 'tipodeobra']);
        const span = findField(['vao', 'vaom', 'vaolivre', 'vaolivrem', 'span', 'spanm', 'comprimentom']);
        const width = findField(['largura', 'larguram', 'width', 'widthm']);
        const normalizedRows = consolidated.rows.map(sourceRow => {
          const row = { ...sourceRow } as RecordRow;
          if (bridgeType && !allHeaders.includes('tipo_ponte')) row['tipo_ponte'] = sourceRow[bridgeType] ?? '';
          if (span && !allHeaders.includes('vao_m')) row['vao_m'] = sourceRow[span] ?? '';
          if (width && !allHeaders.includes('largura_m')) row['largura_m'] = sourceRow[width] ?? '';
          return row;
        });
        const schema: EngineeringColumn[] = allHeaders.map(field => ({
          name: field,
          data_type: field === bridgeType ? 'text' as const : field === span || field === width ? 'decimal' as const : inferType(normalizedRows.map(row => row[field]))
        }));
        for (const [canonical, sourceField] of [['tipo_ponte', bridgeType], ['vao_m', span], ['largura_m', width]] as const) {
          if (sourceField && !allHeaders.includes(canonical)) schema.push({ name: canonical, data_type: canonical === 'tipo_ponte' ? 'text' : 'decimal' });
        }
        setRows(normalizedRows);
        setColumns(schema);
        setDetectedTableCount(completeTables.length);
        setImportSummary({
          identifiedCells,
          unclassifiedCells: Math.max(0, totalFilledCells - identifiedCells),
          tablesFound: detected.length,
          sheetsRead: sheets.length,
          mergedRanges,
          unclassifiedBlocks: completeTables.filter(table => table.id.endsWith(':conteudo-nao-classificado')).length
        });
        setImportWarnings(warnings);
        setFile(source.name);
        setTableName(source.name.replace(/\.(csv|xlsx)$/i, '').replace(/[_-]+/g, ' ').trim() || 'Tabela importada');
        setConfirmOpen(true);
        toast.success('Análise do arquivo concluída.', { description: `${completeTables.length} blocos preservados em uma única estrutura, com ${normalizedRows.length} registros.` });
        return;
      }
      setDetectedTableCount(1);
      setImportWarnings([]);
      const firstSheet = workbook.SheetNames[0];
      if (!firstSheet || !workbook.Sheets[firstSheet]) throw new Error('A planilha não contém uma aba legível.');
      // Ler como matriz para detectar cabeçalhos abaixo de linhas de título/grupo
      // (comuns em planilhas de engenharia com células mescladas).
      const matrix = XLSX.utils.sheet_to_json<unknown[]>(workbook.Sheets[firstSheet]!, {
        header: 1, defval: '', blankrows: false, raw: true
      });
      if (!matrix.length) throw new Error('O arquivo não contém registros.');

      const nonEmpty = (value: unknown) => value !== null && value !== undefined && String(value).trim() !== '';
      const headerCandidates = matrix.slice(0, Math.min(matrix.length, 40)).map((row, index) => {
        const values = row.filter(nonEmpty);
        const normalized = values.map(value => normalize(String(value)).replace(/[^a-z0-9]/g, ''));
        const textCount = values.filter(value => typeof value === 'string' && Number.isNaN(Number(String(value).replace(',', '.')))).length;
        const uniqueCount = new Set(normalized).size;
        const engineeringTerms = /^(obra|nomeobra|data|largura|larguram|vao|vaom|vaolivre|span|secao|elemento|tipo|tipoponte|tipodeponte|comprimento|altura|area|volume|peso|taxas|codigo|id|hviga|laje|af|pap|em|pf)$/;
        const recognized = normalized.filter(value => engineeringTerms.test(value) || /(largura|vao|span|secao|obra|data|compr|altura|area|volume|peso|ponte|elemento|taxa|codigo)/.test(value)).length;
        const next = matrix[index + 1] ?? [];
        const nextFilled = next.filter(nonEmpty).length;
        const nextNumeric = next.filter(value => typeof value === 'number' || (typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(String(value).replace(',', '.'))))).length;
        const density = values.length / Math.max(row.length, 1);
        const score = recognized * 12 + values.length * 2 + textCount + uniqueCount + Math.round(density * 5) + Math.min(nextFilled, values.length) + nextNumeric * 0.5;
        return { index, values, score };
      }).filter(candidate => candidate.values.length >= 2);
      if (!headerCandidates.length) throw new Error('Não foram encontrados cabeçalhos na planilha.');

      // Cabeçalhos de engenharia recebem peso maior que títulos de grupos
      // (ex.: "Dados Geométricos") e linhas de apresentação acima da tabela.
      const header = headerCandidates.sort((a, b) => b.score - a.score || b.index - a.index)[0]!;
      const headers: string[] = [];
      const used = new Set<string>();
      for (let index = 0; index < matrix[header.index]!.length; index++) {
        const raw = matrix[header.index]![index];
        let name = nonEmpty(raw) ? String(raw).trim() : `Coluna ${index + 1}`;
        if (used.has(normalize(name))) name = `${name} ${index + 1}`;
        used.add(normalize(name));
        headers.push(name);
      }
      const parsed: Record<string, unknown>[] = matrix.slice(header.index + 1)
        .filter(row => row.some(nonEmpty))
        .map(row => Object.fromEntries(headers.map((name, index) => [name, row[index] ?? ''])));
      if (!parsed.length) throw new Error('O cabeçalho foi identificado, mas não há registros abaixo dele.');
      const sourceFields = headers;
      if (!sourceFields.length) throw new Error('Não foram encontrados cabeçalhos na planilha.');
      const findField = (aliases: string[]) => sourceFields.find(field => aliases.includes(normalize(field).replace(/[^a-z0-9]/g, '')));
      const bridgeType = findField(['tipoponte', 'tipodeponte', 'ponte', 'tipoobra', 'tipodeobra']);
      const span = findField(['vao', 'vaom', 'vaolivre', 'vaolivrem', 'span', 'spanm', 'comprimentom']);
      const width = findField(['largura', 'larguram', 'width', 'widthm']);
      const normalizedRows = parsed.map(sourceRow => {
        const row: RecordRow = {};
        for (const field of sourceFields) row[field] = convertCell(sourceRow[field]);
        if (bridgeType && !sourceFields.includes('tipo_ponte')) row['tipo_ponte'] = convertCell(sourceRow[bridgeType]);
        if (span && !sourceFields.includes('vao_m')) row['vao_m'] = convertCell(sourceRow[span]);
        if (width && !sourceFields.includes('largura_m')) row['largura_m'] = convertCell(sourceRow[width]);
        return row;
      });
      const schema = sourceFields.map(field => ({ name: field, data_type: field === bridgeType ? 'text' as const : field === span || field === width ? 'decimal' as const : inferType(parsed.map(row => row[field])) }));
      for (const [canonical, sourceField] of [['tipo_ponte', bridgeType], ['vao_m', span], ['largura_m', width]] as const) {
        if (sourceField && !sourceFields.includes(canonical)) schema.push({ name: canonical, data_type: canonical === 'tipo_ponte' ? 'text' : 'decimal' });
      }
      setRows(normalizedRows);
      setColumns(schema);
      setImportSummary({
        identifiedCells: parsed.reduce((total, row) => total + Object.values(row).filter(value => value !== null && value !== undefined && String(value).trim() !== '').length, 0),
        unclassifiedCells: 0,
        tablesFound: 1,
        sheetsRead: 1,
        mergedRanges: workbook.Sheets[firstSheet]?.['!merges']?.length ?? 0,
        unclassifiedBlocks: 0
      });
      setFile(source.name);
      setTableName(source.name.replace(/\.(csv|xlsx)$/i, '').replace(/[_-]+/g, ' ').trim() || 'Tabela importada');
      setConfirmOpen(true);
      toast.success('Dados identificados automaticamente.', { description: `${normalizedRows.length} registros e ${schema.length} colunas reconhecidos.` });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Não foi possível ler o arquivo.');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };
  const performImport = async () => {
    if (!tableName.trim()) { toast.error('Informe um nome para a tabela.'); return; }
    if (demo.tables.some(table => table.name.toLocaleLowerCase('pt-BR') === tableName.trim().toLocaleLowerCase('pt-BR'))) {
      toast.error('Já existe uma tabela com esse nome. Altere o nome antes de confirmar.'); return;
    }
    setBusy(true);
    const table: EngineeringTable = {
      id: `local-${Date.now()}`, name: tableName.trim(), collection: collections.includes('Infraestrutura') ? 'Infraestrutura' : collections[0]!,
      description: `Importação de ${file}. ${detectedTableCount} bloco(s) de tabela analisado(s) e consolidado(s); origem dos registros preservada.`,
      rows, columns, source: file.toLowerCase().endsWith('.csv') ? 'CSV' : 'XLSX',
      status: importWarnings.length ? 'Revisar' : 'Validada', updated: new Date().toLocaleDateString('pt-BR')
    };
    try {
      const next = [table, ...demo.tables];
      const saved = await demo.persistTables(next);
      if (!saved.ok) throw new Error(saved.error || 'Não foi possível gravar na base local.');
      const persisted = saved.tables ?? next;
      const stored = persisted.find(item => item.id === table.id) ?? persisted[0]!;
      demo.setTables(persisted);
      demo.selectTable(stored);
      setImported(stored);
      setConfirmOpen(false);
      toast.success('Tabela importada e salva na base local.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Falha ao importar a tabela.');
    } finally { setBusy(false); }
  };
  const reset = () => { setFile(''); setRows([]); setColumns([]); setImported(null); setTableName(''); setDetectedTableCount(1); setImportWarnings([]); setImportSummary({ identifiedCells: 0, unclassifiedCells: 0, tablesFound: 0, sheetsRead: 0, mergedRanges: 0, unclassifiedBlocks: 0 }); };

  return <>
    <PageHeading eyebrow="ENTRADA DE INFORMAÇÕES" title="Importar dados" description="Selecione uma planilha. O CIO identifica os dados e prepara a tabela automaticamente."><Badge tone="blue">Base local SQLite</Badge></PageHeading>
    <section className="import-panel import-automatic-panel">
      <div className="import-panel-heading"><span className="eyebrow">IMPORTAÇÃO AUTOMÁTICA</span><h2>Escolha uma tabela para importar</h2><p>Arquivos CSV e XLSX são lidos nesta estação. Cabeçalhos, tipos de dados e campos de engenharia são reconhecidos automaticamente.</p></div>
      <input ref={fileRef} type="file" accept=".csv,.xlsx" className="visually-hidden" aria-label="Selecionar arquivo CSV ou XLSX" onChange={event => { const selected = event.target.files?.[0]; if (selected) void choose(selected); }}/>
      {!imported ? <div className={`dropzone ${dragging ? 'dragging' : ''}`} onDragOver={event => { event.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={event => { event.preventDefault(); setDragging(false); const selected = event.dataTransfer.files[0]; if (selected) void choose(selected); }}>
        <span className="upload-symbol"><Upload size={28}/></span><h3>Arraste sua planilha até aqui</h3><p>ou selecione um arquivo no computador</p><Button variant="primary" onClick={() => fileRef.current?.click()}><Upload size={16}/>Importar tabela</Button><small>Formatos aceitos: .csv e .xlsx · Arquivo processado localmente</small>
      </div> : <div className="import-success"><span><CircleCheck size={42}/></span><Badge tone="green">Importação concluída</Badge><h2>Tabela pronta para trabalhar.</h2><p><strong>{imported.name}</strong> foi salva no projeto, com {imported.rows.length} registros e {imported.columns?.length ?? 0} colunas.</p><div className="heading-actions"><Button onClick={reset}><X size={14}/>Importar outra tabela</Button><Button variant="primary" onClick={() => navigate({ to: '/analise' })}>Abrir análise<ArrowUpRight size={15}/></Button></div></div>}
      <div className="import-actions"><span><Database size={13}/> Dados preservados na base SQLite local</span><span>Reconhecimento automático · sem mapeamento manual</span></div>
    </section>
    <Modal open={confirmOpen} onClose={() => { if (!busy) setConfirmOpen(false); }} title="Confirmar importação" description="O CIO identificou os dados da planilha. Deseja continuar?">
      <div className="file-summary"><FileSpreadsheet size={22}/><strong>{file}</strong><Badge tone="green">Identificado</Badge></div>
      <div className="confirm-import">
        <label>Nome da tabela<input value={tableName} onChange={event => setTableName(event.target.value)} maxLength={100}/></label>
        <section className="import-summary" aria-label="Resumo da leitura do arquivo">
          <strong>Resumo do que encontramos</strong>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10, marginTop: 12 }}>
            <div><strong>{importSummary.identifiedCells.toLocaleString('pt-BR')}</strong><small>Valores identificados</small></div>
            <div><strong>{importSummary.unclassifiedCells.toLocaleString('pt-BR')}</strong><small>Valores sem cabeçalho</small></div>
            <div><strong>{importSummary.tablesFound}</strong><small>Tabelas encontradas</small></div>
            <div><strong>{rows.length.toLocaleString('pt-BR')}</strong><small>Linhas preparadas</small></div>
            <div><strong>{columns.length}</strong><small>Colunas na tabela final</small></div>
            <div><strong>{importSummary.sheetsRead}</strong><small>Abas analisadas</small></div>
          </div>
          <div style={{ marginTop: 12 }}>
            <small>{importSummary.tablesFound > 1 ? `${importSummary.tablesFound} tabelas foram reunidas em uma única tabela.` : importSummary.tablesFound === 1 ? 'Uma tabela foi reconhecida.' : 'Não foi possível reconhecer uma tabela; o conteúdo foi mantido em colunas genéricas.'}</small>
            {importSummary.unclassifiedCells > 0 && <small className="import-warning">{importSummary.unclassifiedCells.toLocaleString('pt-BR')} dados não puderam ser associados com segurança a um cabeçalho. Eles foram mantidos em colunas identificadas pela aba e posição.</small>}
            {importSummary.unclassifiedCells === 0 && <small>Todo o conteúdo preenchido foi associado a uma estrutura reconhecida.</small>}
            {importSummary.unclassifiedBlocks > 0 && <small>Há {importSummary.unclassifiedBlocks} bloco(s) com formato diferente; o conteúdo foi mantido para não perder informações.</small>}
            {importSummary.mergedRanges > 0 && <small>{importSummary.mergedRanges} área(s) de células mescladas encontrada(s) no arquivo.</small>}
            {importWarnings.length > 0 && <small className="import-warning">{importWarnings.length} ponto(s) merecem conferência. Os dados serão importados e a tabela ficará marcada para revisão.</small>}
          </div>
        </section>
      </div>
      <div className="modal-actions"><Button type="button" onClick={() => setConfirmOpen(false)} disabled={busy}><X size={14}/>Cancelar</Button><Button type="button" variant="primary" onClick={() => void performImport()} disabled={busy}>{busy ? 'Importando...' : 'Sim, continuar'}<ArrowUpRight size={15}/></Button></div>
    </Modal>
  </>;
}
