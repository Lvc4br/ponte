import { useState } from 'react';
import { toast } from 'sonner';
import { Pencil, Save, X, Table2, Plus, Rows3 } from 'lucide-react';
import { useDemo } from './cio-context';
import { Button, Modal, EmptyState } from './cio-ui';
import { collections, formatNumber, type EngineeringTable, type EngineeringColumn, type RecordRow } from '@/lib/cio-model';

const parseColumns = (source: string): EngineeringColumn[] => {
  const names = source.split(/[,;\n]+/).map(value => value.trim()).filter(Boolean);
  const seen = new Set<string>();
  return names.map(item => {
    const [rawName, rawType] = item.split(':').map(value => value.trim());
    const name = rawName ?? '';
    if (!name || seen.has(name.toLocaleLowerCase('pt-BR'))) return null;
    seen.add(name.toLocaleLowerCase('pt-BR'));
    const type = rawType?.toLowerCase();
    return { name, data_type: type === 'numero' || type === 'decimal' || type === 'number' ? 'decimal' : type === 'inteiro' || type === 'integer' ? 'integer' : type === 'booleano' || type === 'boolean' ? 'boolean' : 'text' } as EngineeringColumn;
  }).filter((column): column is EngineeringColumn => column !== null);
};

export function CatalogPage() {
  const demo = useDemo();
  const { tables, setTables } = demo;
  const [editing, setEditing] = useState<EngineeringTable | null>(null);
  const [creating, setCreating] = useState(false);
  const [recordTable, setRecordTable] = useState<EngineeringTable | null>(null);
  const [recordIndex, setRecordIndex] = useState<number | null>(null);
  const [form, setForm] = useState({ name: '', description: '' });
  const [createForm, setCreateForm] = useState({ name: '', collection: collections[0]!, columns: 'id:text\nnome_obra:text\ntipo_ponte:text\nvao_m:decimal\nlargura_m:decimal' });
  const [recordValues, setRecordValues] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const saveTables = async (next: EngineeringTable[], success: string): Promise<EngineeringTable[] | null> => {
    setSaving(true);
    const result = await demo.persistTables(next);
    setSaving(false);
    if (!result.ok) { toast.error(result.error || 'Não foi possível salvar na base local.'); return null; }
    const persisted = result.tables ?? next;
    setTables(persisted);
    toast.success(success);
    return persisted;
  };
  const openEditor = (table: EngineeringTable) => {
    setEditing(table);
    setForm({ name: table.name, description: table.description ?? '' });
  };
  const save = async () => {
    if (!editing || !form.name.trim()) { toast.error('Informe o nome da tabela.'); return; }
    if (tables.some(table => table.id !== editing.id && table.name.trim().toLocaleLowerCase('pt-BR') === form.name.trim().toLocaleLowerCase('pt-BR'))) { toast.error('Já existe uma tabela com esse nome.'); return; }
    const next = tables.map(table => table.id === editing.id ? { ...table, name: form.name.trim(), description: form.description.trim(), updated: new Date().toLocaleDateString('pt-BR') } : table);
    if (await saveTables(next, 'Tabela atualizada na base local.')) setEditing(null);
  };
  const create = async () => {
    const name = createForm.name.trim();
    const columns = parseColumns(createForm.columns);
    if (!name) { toast.error('Informe o nome da tabela.'); return; }
    if (!columns.length) { toast.error('Informe pelo menos uma coluna.'); return; }
    if (tables.some(table => table.name.toLocaleLowerCase('pt-BR') === name.toLocaleLowerCase('pt-BR'))) { toast.error('Já existe uma tabela com esse nome.'); return; }
    const table: EngineeringTable = { id: `local-${Date.now()}`, name, collection: createForm.collection, description: 'Tabela criada manualmente no projeto.', columns, rows: [], source: 'LOCAL', status: 'Validada', updated: new Date().toLocaleDateString('pt-BR') };
    const persisted = await saveTables([table, ...tables], 'Tabela criada no projeto.');
    if (persisted) {
      const created = persisted.find(item => item.name === name);
      if (created) demo.selectTable(created);
      setCreating(false);
      setCreateForm({ name: '', collection: collections[0]!, columns: 'id:text\nnome_obra:text\ntipo_ponte:text\nvao_m:decimal\nlargura_m:decimal' });
    }
  };
  const openRecord = (table: EngineeringTable, index: number | null = null) => {
    setRecordTable(table);
    setRecordIndex(index);
    setRecordValues(Object.fromEntries((table.columns ?? []).map(column => [column.name, index === null ? '' : String(table.rows[index]?.[column.name] ?? '')])));
  };
  const addRecord = async () => {
    if (!recordTable) return;
    const row: RecordRow = {};
    for (const column of recordTable.columns ?? []) {
      const value = recordValues[column.name] ?? '';
      if (column.required && !value.trim()) { toast.error(`Preencha ${column.name}.`); return; }
      if (value.trim() && (column.data_type === 'decimal' || column.data_type === 'integer')) {
        const number = Number(value.replace(',', '.'));
        if (!Number.isFinite(number)) { toast.error(`O campo ${column.name} precisa ser numérico.`); return; }
        row[column.name] = number;
      } else row[column.name] = value;
    }
    const next = tables.map(table => table.id === recordTable.id ? { ...table, rows: recordIndex === null ? [...table.rows, row] : table.rows.map((current, index) => index === recordIndex ? row : current), updated: new Date().toLocaleDateString('pt-BR') } : table);
    if (await saveTables(next, recordIndex === null ? 'Registro adicionado à tabela.' : 'Registro atualizado.')) { setRecordTable(null); setRecordIndex(null); }
  };

  return <>
    <section className="catalog-panel catalog-simple-panel">
      <div className="catalog-simple-heading">
        <div><Table2 size={18}/><h2>Tabelas de engenharia</h2></div>
        <div className="catalog-simple-actions"><span>{formatNumber(tables.length)} tabelas</span><Button variant="primary" onClick={() => setCreating(true)}><Plus size={15}/>Criar tabela</Button></div>
      </div>
      {tables.length === 0 ? <EmptyState title="Nenhuma tabela cadastrada" description="Crie uma tabela neste projeto ou importe uma planilha."><Button variant="primary" onClick={() => setCreating(true)}><Plus size={15}/>Criar primeira tabela</Button></EmptyState> : <div className="catalog-table-wrap">
        <table className="catalog-table catalog-simple-table">
          <thead><tr><th>Nome da tabela</th><th className="numeric">Registros</th><th>Última atualização</th><th className="actions-cell">Ações</th></tr></thead>
          <tbody>{tables.map(table => <tr key={table.id}>
            <td><span className="catalog-simple-name"><Table2 size={16}/><strong>{table.name}</strong></span></td>
            <td className="numeric mono">{formatNumber(table.rows.length)}</td>
            <td className="date-cell">{table.updated}</td>
            <td className="actions-cell"><div className="catalog-row-actions">{table.rows.length > 0 && <Button onClick={() => openRecord(table, 0)}><Pencil size={14}/>Editar dados</Button>}<Button onClick={() => openRecord(table)} disabled={!table.columns?.length}><Rows3 size={14}/>Adicionar registro</Button><Button onClick={() => openEditor(table)}><Pencil size={14}/>Editar tabela</Button></div></td>
          </tr>)}</tbody>
        </table>
      </div>}
    </section>
    <Modal open={creating} onClose={() => setCreating(false)} title="Criar tabela no projeto" description="Defina o nome, a coleção e as colunas. A estrutura será salva na base local SQLite.">
      <form className="form-stack" onSubmit={event => { event.preventDefault(); void create(); }}>
        <label>Nome da tabela *<input autoFocus required maxLength={100} value={createForm.name} onChange={event => setCreateForm(previous => ({ ...previous, name: event.target.value }))} placeholder="Ex.: Cadastro de pontes"/></label>
        <label>Projeto / coleção<select value={createForm.collection} onChange={event => setCreateForm(previous => ({ ...previous, collection: event.target.value }))}>{collections.map(item => <option key={item}>{item}</option>)}</select></label>
        <label>Colunas (uma por linha, formato nome:tipo)<textarea rows={7} value={createForm.columns} onChange={event => setCreateForm(previous => ({ ...previous, columns: event.target.value }))}/></label>
        <p className="info-text">Tipos aceitos: texto, decimal, inteiro e booleano. Exemplo: vao_m:decimal.</p>
        <div className="modal-actions"><Button type="button" onClick={() => setCreating(false)}><X size={14}/>Cancelar</Button><Button type="submit" variant="primary" disabled={saving}><Plus size={14}/>Criar tabela</Button></div>
      </form>
    </Modal>
    <Modal open={recordTable !== null} onClose={() => setRecordTable(null)} title={recordIndex === null ? "Adicionar registro" : "Editar registro"} description={recordTable?.name ?? 'Preencha os campos da tabela.'}>
      <form className="form-stack" onSubmit={event => { event.preventDefault(); void addRecord(); }}>
        {recordTable && recordTable.rows.length > 0 && <label>Registro para editar<select value={recordIndex ?? 0} onChange={event => { const index = Number(event.target.value); setRecordIndex(index); setRecordValues(Object.fromEntries((recordTable.columns ?? []).map(column => [column.name, String(recordTable.rows[index]?.[column.name] ?? '')]))); }}>{recordTable.rows.map((_, index) => <option key={index} value={index}>Registro {index + 1}</option>)}</select></label>}
        {(recordTable?.columns ?? []).map(column => <label key={column.name}>{column.name}{column.required ? ' *' : ''}<input required={!!column.required} type={column.data_type === 'decimal' || column.data_type === 'integer' ? 'number' : 'text'} step={column.data_type === 'decimal' ? 'any' : undefined} value={recordValues[column.name] ?? ''} onChange={event => setRecordValues(previous => ({ ...previous, [column.name]: event.target.value }))}/></label>)}
        <div className="modal-actions"><Button type="button" onClick={() => setRecordTable(null)}><X size={14}/>Cancelar</Button><Button type="submit" variant="primary" disabled={saving}><Save size={14}/>{recordIndex === null ? "Salvar registro" : "Salvar alterações"}</Button></div>
      </form>
    </Modal>
    <Modal open={editing !== null} onClose={() => setEditing(null)} title="Editar tabela" description="Altere as informações da tabela selecionada.">
      <form className="form-stack" onSubmit={event => { event.preventDefault(); void save(); }}>
        <label>Nome da tabela *<input autoFocus required maxLength={100} value={form.name} onChange={event => setForm(previous => ({ ...previous, name: event.target.value }))}/></label>
        <label>Descrição<textarea rows={3} value={form.description} onChange={event => setForm(previous => ({ ...previous, description: event.target.value }))}/></label>
        <div className="modal-actions"><Button type="button" onClick={() => setEditing(null)}><X size={14}/>Cancelar</Button><Button type="submit" variant="primary" disabled={saving}><Save size={14}/>Salvar alterações</Button></div>
      </form>
    </Modal>
  </>;
}
