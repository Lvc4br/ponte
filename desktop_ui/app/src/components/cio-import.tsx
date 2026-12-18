import { useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import { useNavigate } from '@tanstack/react-router';
import { Upload, FileSpreadsheet, CircleCheck, Database, ArrowUpRight, X } from 'lucide-react';
import { toast } from 'sonner';
import { useDemo } from './cio-context';
import { Button, Badge, PageHeading, Modal } from './cio-ui';
import { collections, normalize, type RecordRow, type EngineeringTable, type EngineeringColumn } from '@/lib/cio-model';
import { consolidateCompatibleTables, scanEngineeringTables, type MatrixRow } from '@/lib/excel-table-scanner';

function convertCell(value: unknown): string | number | null {
  if (value === null || value === undefined || (typeof value === 'string' && value.trim() === '')) return null;
  if (typeof value === 'number') return Number.isFinite(value) ? value : String(value);
  if (typeof value === 'boolean') return value ? 'Sim' : 'Não';
  if (value instanceof Date) return value.toLocaleDateString('pt-BR');
  return String(value).trim();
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

  const choose = async (source: File) => {
    if (!/\.(csv|xlsx)$/i.test(source.name)) { toast.error('Escolha um arquivo CSV ou XLSX.'); return; }
    try {
      const workbook = XLSX.read(await source.arrayBuffer(), { type: 'array', cellDates: true });
      const firstSheet = workbook.SheetNames[0];
      if (!firstSheet || !workbook.Sheets[firstSheet]) throw new Error('A planilha não contém uma aba legível.');
      // Ler como matriz para detectar cabeçalhos abaixo de linhas de título/grupo
      // (comuns em planilhas de engenharia com células mescladas).
      const worksheet = workbook.Sheets[firstSheet]!;
      const containsFormula = Object.entries(worksheet).some(([address, cell]) =>
        !address.startsWith('!') && typeof cell === 'object' && cell !== null &&
        'f' in cell && Boolean((cell as { f?: unknown }).f)
      );
      if (containsFormula) {
        throw new Error('O arquivo contém fórmulas que ainda não podem ser preservadas integralmente. Nenhum dado foi importado.');
      }
      const matrix = XLSX.utils.sheet_to_json<unknown[]>(worksheet, {
        header: 1, defval: '', blankrows: true, raw: true
      });
      if (!matrix.length) throw new Error('O arquivo não contém registros.');

      const scan = scanEngineeringTables(matrix as MatrixRow[]);
      if (!scan.tables.length) {
        throw new Error('Não foi possível reconhecer uma tabela de engenharia com segurança. Nenhum dado foi importado.');
      }
      if (scan.ambiguousRegions > 0 || scan.unclassifiedRows.length > 0) {
        throw new Error('Há informações cuja estrutura não pôde ser confirmada. Nenhum dado foi importado para evitar mistura ou perda de informações.');
      }
      const consolidated = consolidateCompatibleTables(scan.tables);
      if (!consolidated.ok || !consolidated.table) {
        throw new Error('Foram encontradas tabelas diferentes ou campos incompatíveis. O CIO não vai misturar esses dados automaticamente.');
      }

      const sourceFields = consolidated.table.headers;
      const parsed = consolidated.table.rows;
      const sourceRows = consolidated.table.sourceRows;
      if (!sourceFields.length || !parsed.length) throw new Error('A tabela identificada não contém registros aproveitáveis.');
      const findField = (aliases: string[]) => sourceFields.find(field => aliases.includes(normalize(field).replace(/[^a-z0-9]/g, '')));
      const bridgeType = findField(['tipoponte', 'tipodeponte', 'ponte', 'tipoobra', 'tipodeobra']);
      const span = findField(['vao', 'vaom', 'vaolivre', 'vaolivrem', 'span', 'spanm', 'comprimentom']);
      const width = findField(['largura', 'larguram', 'larg', 'width', 'widthm']);
      const normalizedRows = parsed.map((sourceRow, index) => {
        const row: RecordRow = {};
        for (const field of sourceFields) row[field] = convertCell(sourceRow[field]);
        const origin = sourceRows[index];
        row["__source_table"] = origin?.tableId ?? null;
        row["__source_row"] = origin ? origin.row + 1 : null;
        if (bridgeType && !sourceFields.includes('tipo_ponte')) row['tipo_ponte'] = convertCell(sourceRow[bridgeType]);
        if (span && !sourceFields.includes('vao_m')) row['vao_m'] = convertCell(sourceRow[span]);
        if (width && !sourceFields.includes('largura_m')) row['largura_m'] = convertCell(sourceRow[width]);
        return row;
      });
      const schema = sourceFields.map(field => ({ name: field, data_type: field === bridgeType ? 'text' as const : field === span || field === width ? 'decimal' as const : inferType(parsed.map(row => row[field])) }));
      schema.push(
        { name: "__source_table", data_type: "text" },
        { name: "__source_row", data_type: "integer" }
      );
      for (const [canonical, sourceField] of [['tipo_ponte', bridgeType], ['vao_m', span], ['largura_m', width]] as const) {
        if (sourceField && !sourceFields.includes(canonical)) schema.push({ name: canonical, data_type: canonical === 'tipo_ponte' ? 'text' : 'decimal' });
      }
      setRows(normalizedRows);
      setColumns(schema);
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
      description: `Importação automática de ${file}. Colunas originais e origem de cada registro preservadas.`,
      rows, columns, source: file.toLowerCase().endsWith('.csv') ? 'CSV' : 'XLSX',
      status: 'Validada', updated: new Date().toLocaleDateString('pt-BR')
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
  const reset = () => { setFile(''); setRows([]); setColumns([]); setImported(null); setTableName(''); };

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
      <div className="confirm-import"><label>Nome da tabela<input value={tableName} onChange={event => setTableName(event.target.value)} maxLength={100}/></label><div className="import-summary"><Database size={20}/><span><strong>{rows.length} registros identificados</strong><small>{columns.length} colunas preservadas · campos de ponte, vão e largura detectados quando disponíveis</small></span></div></div>
      <div className="modal-actions"><Button type="button" onClick={() => setConfirmOpen(false)} disabled={busy}><X size={14}/>Cancelar</Button><Button type="button" variant="primary" onClick={() => void performImport()} disabled={busy}>{busy ? 'Importando...' : 'Sim, continuar'}<ArrowUpRight size={15}/></Button></div>
    </Modal>
  </>;
}
