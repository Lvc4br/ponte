import { useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import { Link, useNavigate } from '@tanstack/react-router';
import { Upload, FileSpreadsheet, ChevronRight, ChevronLeft, Check, CircleCheck, AlertTriangle, X, ArrowUpRight, Database, LoaderCircle } from 'lucide-react';
import { toast } from 'sonner';
import { useDemo } from './cio-context';
import { Button, Badge, PageHeading, DataGrid, SupportDetails } from './cio-ui';
import { collections, fieldLabel, type RecordRow, type EngineeringTable } from '@/lib/cio-model';
import { importTargets, requiredTargets, validateImport } from '@/lib/cio-import';
const stepNames = ['Selecionar arquivo', 'Prévia dos dados', 'Mapear colunas', 'Validar', 'Confirmar', 'Resultado'];
export function ImportPage() {
  const demo = useDemo(); const navigate = useNavigate(); const fileRef = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState(0); const [file, setFile] = useState(''); const [rows, setRows] = useState<RecordRow[]>([]); const [mapping, setMapping] = useState<Record<string, string>>({});
  const [name, setName] = useState('Nova tabela importada'); const [collection, setCollection] = useState(collections[0]!); const [policy, setPolicy] = useState<'ignore' | 'replace'>('ignore'); const [skipInvalid, setSkipInvalid] = useState(true);
  const [dragging, setDragging] = useState(false); const [progress, setProgress] = useState(0); const [busy, setBusy] = useState(false); const [imported, setImported] = useState<EngineeringTable | null>(null);
  const result = useMemo(() => validateImport(rows, mapping, policy), [rows, mapping, policy]);
  const choose = async (source: File) => {
    if (!/\.(csv|xlsx)$/i.test(source.name)) { toast.error('Escolha um arquivo CSV ou XLSX.'); return; }
    try {
      const workbook = XLSX.read(await source.arrayBuffer(), { type: 'array', cellDates: true });
      const firstSheet = workbook.SheetNames[0];
      if (!firstSheet) throw new Error('A planilha não contém uma aba legível.');
      const sheet = workbook.Sheets[firstSheet];
      if (!sheet) throw new Error('A planilha não contém uma aba legível.');
      const parsed = XLSX.utils.sheet_to_json<RecordRow>(sheet, { defval: '' });
      const firstRow = parsed[0];
      if (!firstRow) throw new Error('O arquivo não contém registros.');
      const sourceFields = Object.keys(firstRow);
      setRows(parsed);
      setMapping(Object.fromEntries(sourceFields.map(field => [field, importTargets.includes(field) ? field : ''])));
      setFile(source.name);
      toast.success('Arquivo lido localmente.', { description: `${parsed.length} registros carregados para validação. Nenhum dado foi enviado.` });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Não foi possível ler o arquivo.');
    }
  };
  const downloadTemplate = () => {
    const sheet = XLSX.utils.aoa_to_sheet([importTargets]);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, sheet, 'Dados técnicos');
    XLSX.writeFile(workbook, 'modelo_importacao_cio.xlsx');
  };
  const next = () => {
    if (step === 0 && !file) { toast.error('Selecione um arquivo CSV ou XLSX.'); return; }
    if (step === 2 && (result.missing.length || result.repeated.length)) { toast.error(result.missing.length ? 'Mapeie todos os campos obrigatórios antes de continuar.' : 'Cada campo de destino pode ser usado apenas uma vez.'); return; }
    if (step === 3 && result.errors.length && !skipInvalid) { toast.error('Existem linhas inválidas. Ative “Ignorar linhas inválidas” para continuar.'); return; }
    setStep(Math.min(5, step + 1));
  };
  const performImport = async () => {
    if (!name.trim()) { toast.error('Informe um nome para a tabela.'); return; }
    if (demo.tables.some(t => t.name.toLowerCase() === name.trim().toLowerCase())) { toast.error('Esse nome já existe. Escolha outro para a nova tabela.'); return; }
    if (!result.rows.length || result.missing.length || result.repeated.length || (!skipInvalid && result.errors.length)) { toast.error('Revise a validação antes de confirmar.'); return; }
    setBusy(true); setProgress(100);
    try {
      const table: EngineeringTable = { id: `local-${Date.now()}`, name: name.trim(), collection, description: `Importado localmente de ${file}.`, rows: result.rows, source: file.toLowerCase().endsWith('.csv') ? 'CSV' : 'XLSX', status: 'Validada', updated: new Date().toLocaleDateString('pt-BR') };
      const nextTables = [table, ...demo.tables];
      const saved = await demo.persistTables(nextTables);
      if (!saved.ok) throw new Error(saved.error || 'Falha ao gravar no SQLite.');
      const persistedTables = saved.tables ?? nextTables;
      const persistedTable = persistedTables[0] ?? table;
      demo.setTables(persistedTables);
      demo.selectTable(persistedTable);
      setImported(persistedTable); setStep(5);
      toast.success('Importação concluída. Os dados foram gravados na base local.');
    } catch (error) { toast.error(error instanceof Error ? error.message : 'Não foi possível gravar a tabela na base local.'); }
    finally { setBusy(false); }
  };
  const reset = () => { setStep(0); setFile(''); setRows([]); setImported(null); setName('Nova tabela importada'); setProgress(0); };
  return <>
    <PageHeading eyebrow="ENTRADA DE INFORMAÇÕES" title="Importar dados" description="Da planilha à análise, com estrutura e confiança."><Badge tone="blue">Base local SQLite</Badge></PageHeading>
    <div className="import-stepper">{stepNames.map((label, i) => <div className={`step ${step === i ? 'current' : ''} ${step > i ? 'complete' : ''}`} key={label}><span>{step > i ? <Check size={15}/> : i + 1}</span><strong>{label}</strong>{i < 5 && <ChevronRight size={14}/>}</div>)}</div>
    <section className="import-panel"><div className="import-panel-heading"><span className="eyebrow">ETAPA {String(step + 1).padStart(2, '0')} DE 06</span><h2>{['Selecione sua fonte de dados', 'Confira a estrutura do arquivo', 'Conecte suas colunas aos campos técnicos', 'Verifique a qualidade dos registros', 'Tudo pronto para importar?', 'Sua tabela já está na base local'][step]}</h2><p>{['CSV ou XLSX. O arquivo é lido e validado inteiramente nesta estação.', 'Visualize as primeiras linhas antes de definir o mapeamento.', 'Os campos obrigatórios garantem que os registros possam ser identificados.', 'Resolva os avisos e escolha como tratar duplicados e linhas inválidas.', 'Confira as informações. Nenhum dado será enviado a um servidor.', 'Os registros validados estão disponíveis no catálogo e na análise.'][step]}</p></div>
    {step === 0 && <><input ref={fileRef} type="file" accept=".csv,.xlsx" className="visually-hidden" aria-label="Selecionar arquivo CSV ou XLSX" onChange={e => { const f = e.target.files?.[0]; if (f) void choose(f); }}/><div className={`dropzone ${dragging ? 'dragging' : ''}`} onDragOver={e => { e.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={e => { e.preventDefault(); setDragging(false); const f = e.dataTransfer.files[0]; if (f) void choose(f); }}><span className="upload-symbol"><Upload size={28}/></span><h3>Arraste sua planilha até aqui</h3><p>ou selecione um arquivo no seu computador</p><Button variant="primary" onClick={() => fileRef.current?.click()}><Upload size={16}/>Selecionar arquivo</Button><small>Formatos aceitos: .csv e .xlsx · Nenhum upload real</small></div>{file && <div className="selected-file"><FileSpreadsheet size={21}/><span><strong>{file}</strong><small>{rows.length} registros · arquivo lido localmente</small></span><Badge tone="green">Carregado</Badge><button aria-label="Remover arquivo" onClick={() => { setFile(''); setRows([]); }}><X size={16}/></button></div>}<div className="sample-file-card"><FileSpreadsheet size={24}/><div><strong>Precisa de um modelo de planilha?</strong><p>Baixe os cabeçalhos aceitos para preencher com seus dados.</p></div><Button onClick={() => downloadTemplate()}>Baixar modelo de importação<ArrowUpRight size={15}/></Button></div></>}
    {step === 1 && <><div className="file-summary"><FileSpreadsheet size={20}/><strong>{file}</strong><Badge>{rows.length} linhas</Badge><Badge>{Object.keys(rows[0] ?? {}).length} colunas</Badge><Badge tone="blue">Arquivo local</Badge></div><div className="import-preview"><DataGrid rows={rows.slice(0, 6)}/></div><p className="info-text">Prévia de 6 das {rows.length} linhas do arquivo selecionado.</p></>}
    {step === 2 && <><div className="mapping-table"><div className="mapping-head"><span>COLUNA DE ORIGEM</span><span>EXEMPLO</span><span>CAMPO DE DESTINO</span></div>{Object.keys(rows[0] ?? {}).map(field => <div className="mapping-row" key={field}><strong>{field}</strong><span>{String(rows[0]?.[field] ?? '—')}</span><label className="mapping-target"><select aria-label={`Mapear ${field}`} value={mapping[field] ?? ''} onChange={e => setMapping(prev => ({ ...prev, [field]: e.target.value }))}><option value="">Não importar</option>{importTargets.map(target => <option key={target} value={target}>{fieldLabel(target)}{requiredTargets.includes(target) ? ' *' : ''}</option>)}</select>{requiredTargets.includes(mapping[field] ?? '') && <Badge tone="blue">Obrigatório</Badge>}</label></div>)}</div>{result.missing.length > 0 && <div className="inline-error" role="alert">Campos obrigatórios sem mapeamento: {result.missing.map(fieldLabel).join(', ')}.</div>}{result.repeated.length > 0 && <div className="inline-error" role="alert">Um campo de destino está mapeado mais de uma vez.</div>}</>}
    {step === 3 && <><div className="validation-stats"><div className="validation-good"><CircleCheck size={22}/><strong>{result.rows.length}</strong><span>registros válidos</span></div><div className="validation-warning"><CopySymbol/><strong>{result.duplicates}</strong><span>duplicado(s)</span></div><div className="validation-error"><AlertTriangle size={22}/><strong>{result.errors.length}</strong><span>linha(s) inválida(s)</span></div></div><div className="validation-options"><label>Identificações duplicadas<select value={policy} onChange={e => setPolicy(e.target.value as 'ignore' | 'replace')}><option value="ignore">Ignorar duplicados (manter primeiro)</option><option value="replace">Substituir pelo último registro</option></select></label><label className="check-label"><input type="checkbox" checked={skipInvalid} onChange={e => setSkipInvalid(e.target.checked)}/>Ignorar linhas inválidas na importação</label></div><div className="validation-message"><AlertTriangle size={18}/><div><strong>Uma linha precisa de atenção</strong>{result.errors.map(error => <p key={error.row}>Linha {error.row}: {error.message}</p>)}<p>Ao ignorá-la, os demais registros poderão ser importados normalmente.</p></div></div><SupportDetails>{JSON.stringify({ source: 'LOCAL_FILE', total: rows.length, errors: result.errors, duplicates: result.duplicates, policy }, null, 2)}</SupportDetails></>}
    {step === 4 && <><div className="confirm-import"><label>Nome da tabela *<input value={name} onChange={e => setName(e.target.value)} placeholder="Nome da nova tabela" maxLength={80}/></label><label>Coleção técnica<select value={collection} onChange={e => setCollection(e.target.value)}>{collections.map(c => <option key={c}>{c}</option>)}</select></label><div className="import-summary"><Database size={21}/><span><strong>{result.rows.length} registros serão adicionados</strong><small>{result.duplicates} duplicado(s) tratado(s) · {result.errors.length} linha(s) ignorada(s)</small></span><Badge tone="green">Validado</Badge></div><p className="info-text">A nova tabela será selecionada automaticamente em Análise de engenharia. Os dados são gravados na base SQLite local.</p></div>{busy && <div className="import-progress" role="status"><div><LoaderCircle className="spinning" size={17}/><span>Organizando os registros...</span><strong>{progress}%</strong></div><progress value={progress} max={100}/></div>}</>}
    {step === 5 && <div className="import-success"><span><CircleCheck size={42}/></span><Badge tone="green">Importação concluída</Badge><h2>Dados organizados. Prontos para analisar.</h2><p><strong>{imported?.name}</strong> foi adicionada à coleção {imported?.collection}.</p><div className="success-summary"><div><strong>{imported?.rows.length}</strong><small>registros importados</small></div><div><strong>{result.duplicates}</strong><small>duplicados tratados</small></div><div><strong>{result.errors.length}</strong><small>linhas ignoradas</small></div></div><div className="heading-actions"><Link to="/" className="btn btn-secondary">Ver no catálogo</Link><Button variant="primary" onClick={() => navigate({ to: '/analise' })}>Analisar tabela<ArrowUpRight size={15}/></Button></div><button className="text-link" onClick={reset}>Importar outra tabela</button></div>}
    {step < 5 && <div className="import-actions"><span><ShieldIcon/> Somente nesta estação · sem envio de arquivos</span><div>{step > 0 && <Button disabled={busy} onClick={() => setStep(step - 1)}><ChevronLeft size={15}/>Voltar</Button>}{step < 4 ? <Button variant="primary" onClick={next} disabled={step === 0 && !file}>Continuar<ChevronRight size={15}/></Button> : <Button variant="primary" onClick={performImport} disabled={busy}>{busy ? 'Importando...' : 'Confirmar importação'}<Check size={15}/></Button>}</div></div>}
    </section>
  </>;
}
function CopySymbol() { return <FileSpreadsheet size={22}/>; } function ShieldIcon() { return <Database size={13}/>; }