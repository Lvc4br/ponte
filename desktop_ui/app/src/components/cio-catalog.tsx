import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Pencil, Save, X, Table2, Plus, Trash2, Rows3, Columns3 } from 'lucide-react';
import { useDemo } from './cio-context';
import { Button, Modal, EmptyState } from './cio-ui';
import { formatNumber, type EngineeringTable, type EngineeringColumn, type RecordRow } from '@/lib/cio-model';
  const names = source.split(/[,;\n]+/).map(value => value.trim()).filter(Boolean);
const parseColumns = (source: string): EngineeringColumn[] => {
  const names = source.split(/[,;\\n]+/).map(value => value.trim()).filter(Boolean);
  const seen = new Set<string>();
  return names.map(item => {
    const [rawName, rawType] = item.split(':').map(value => value.trim());
    const name = rawName ?? '';
    const key = name.toLocaleLowerCase('pt-BR');
    if (!name || seen.has(key)) return null;
    seen.add(key);
    const type = rawType?.toLowerCase();
    return { name, data_type: type === 'numero' || type === 'decimal' || type === 'number' ? 'decimal' : type === 'inteiro' || type === 'integer' ? 'integer' : type === 'booleano' || type === 'boolean' ? 'boolean' : 'text' } as EngineeringColumn;
  }).filter((column): column is EngineeringColumn => column !== null);
};

export function CatalogPage() {
  const demo = useDemo();
  const { tables, setTables } = demo;
  const [editing, setEditing] = useState<EngineeringTable | null>(null);
  const [creating, setCreating] = useState(false);
  const [gridTable, setGridTable] = useState<EngineeringTable | null>(null);
  const [gridRows, setGridRows] = useState<RecordRow[]>([]);
  const [newColumn, setNewColumn] = useState('');
  const [deleting, setDeleting] = useState<EngineeringTable | null>(null);
  const [form, setForm] = useState({ name: '', description: '' });
  const [createForm, setCreateForm] = useState({ name: '', columns: 'id:text\nnome_obra:text\ntipo_ponte:text\nvao_m:decimal\nlargura_m:decimal' });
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
    const table: EngineeringTable = { id: `local-${Date.now()}`, name, collection: '', description: 'Tabela criada manualmente.', columns, rows: [], source: 'LOCAL', status: 'Validada', updated: new Date().toLocaleDateString('pt-BR') };
    const persisted = await saveTables([table, ...tables], 'Tabela criada na base local.');
    if (persisted) {
      const created = persisted.find(item => item.name === name);
      if (created) demo.selectTable(created);
      setCreating(false);
  const [createForm, setCreateForm] = useState({ name: '', columns: 'id:text\nnome_obra:text\ntipo_ponte:text\nvao_m:decimal\nlargura_m:decimal' });
    }
  };
  const openGrid = (table: EngineeringTable) => {
    setGridTable(table);
    setGridRows(table.rows.map(row => ({ ...row })));
    setNewColumn('');
  };
  const fields = useMemo(() => gridTable?.columns?.map(column => column.name) ?? [...new Set(gridRows.flatMap(row => Object.keys(row).filter(key => !key.startsWith('__'))))], [gridTable, gridRows]);
  const updateCell = (rowIndex: number, field: string, value: string) => {
    setGridRows(previous => previous.map((row, index) => index === rowIndex ? { ...row, [field]: value } : row));
  };
  const addGridRow = () => {
    if (!gridTable) return;
    setGridRows(previous => [...previous, Object.fromEntries(fields.map(field => [field, '']))]);
  };
  const addGridColumn = () => {
    const name = newColumn.trim();
    if (!gridTable || !name) return;
    if (fields.some(field => field.toLocaleLowerCase('pt-BR') === name.toLocaleLowerCase('pt-BR'))) { toast.error('Essa coluna já existe.'); return; }
    setGridTable(previous => previous ? { ...previous, columns: [...(previous.columns ?? fields.map(field => ({ name: field, data_type: 'text' as const }))), { name, data_type: 'text' }] } : previous);
    setGridRows(previous => previous.map(row => ({ ...row, [name]: '' })));
    setNewColumn('');
  };
  const removeGridColumn = (field: string) => {
    if (!gridTable) return;
    if (fields.length <= 1) { toast.error('A tabela precisa manter pelo menos uma coluna.'); return; }
    setGridTable(previous => previous ? { ...previous, columns: (previous.columns ?? []).filter(column => column.name !== field) } : previous);
    setGridRows(previous => previous.map(row => { const copy = { ...row }; delete copy[field]; return copy; }));
  };
  const saveGrid = async () => {
    if (!gridTable) return;
    const columns = (gridTable.columns ?? fields.map(name => ({ name, data_type: 'text' as const }))).map(column => ({ ...column }));
    const rows = gridRows.map(row => ({
      ...Object.fromEntries(columns.map(column => {
        const raw = row[column.name] ?? '';
        if ((column.data_type === 'decimal' || column.data_type === 'integer') && String(raw).trim() !== '') {
          const parsed = Number(String(raw).replace(',', '.'));
          return [column.name, Number.isFinite(parsed) ? parsed : String(raw)];
        }
        return [column.name, raw];
      })),
      ...(row.__record_id ? { __record_id: row.__record_id } : {}),
      ...(row.__work_type ? { __work_type: row.__work_type } : {}),
      ...(row.__record_updated ? { __record_updated: row.__record_updated } : {}),
    }));
    const updated = { ...gridTable, columns, rows, updated: new Date().toLocaleDateString('pt-BR') };
    const next = tables.map(table => table.id === updated.id ? updated : table);
    const persisted = await saveTables(next, 'Alterações da planilha salvas na base local.');
    if (persisted) setGridTable(persisted.find(table => table.id === updated.id) ?? updated);
  };
  const deleteTable = async () => {
    if (!deleting) return;
    const remaining = tables.filter(table => table.id !== deleting.id);
    const persisted = await saveTables(remaining, 'Tabela excluída da base local.');
    if (persisted) {
      if (demo.selectedId === deleting.id) {
        const first = persisted[0];
        if (first) demo.selectTable(first);
      }
      setDeleting(null);
    }
  };

  return <>
    <section className="catalog-panel catalog-simple-panel">
      <div className="catalog-simple-heading">
        <div><Table2 size={18}/><h2>Tabelas de engenharia</h2></div>
        <div className="catalog-simple-actions"><span>{formatNumber(tables.length)} tabelas</span><Button variant="primary" onClick={() => setCreating(true)}><Plus size={15}/>Criar tabela</Button></div>
      </div>
      {tables.length === 0 ? <EmptyState title="Nenhuma tabela cadastrada" description="Crie uma tabela ou importe uma planilha."><Button variant="primary" onClick={() => setCreating(true)}><Plus size={15}/>Criar primeira tabela</Button></EmptyState> : <div className="catalog-table-wrap">
        <table className="catalog-table catalog-simple-table">
          <thead><tr><th>Nome da tabela</th><th className="numeric">Registros</th><th>Última atualização</th><th className="actions-cell">Ações</th></tr></thead>
          <tbody>{tables.map(table => <tr key={table.id}>
            <td><span className="catalog-simple-name"><Table2 size={16}/><strong>{table.name}</strong></span></td>
            <td className="numeric mono">{formatNumber(table.rows.length)}</td>
            <td className="date-cell">{table.updated}</td>
            <td className="actions-cell"><div className="catalog-row-actions"><Button onClick={() => openGrid(table)}><Pencil size={14}/>Editar planilha</Button><Button onClick={() => openEditor(table)}><Rows3 size={14}/>Propriedades</Button><Button variant="danger" onClick={() => setDeleting(table)}><Trash2 size={14}/>Excluir</Button></div></td>
          </tr>)}</tbody>
        </table>
      </div>}
    </section>
    <Modal open={creating} onClose={() => setCreating(false)} title="Criar tabela" description="Defina o nome e as colunas. A tabela será criada diretamente na base local, sem projeto ou coleção.">
      <form className="form-stack" onSubmit={event => { event.preventDefault(); void create(); }}>
        <label>Nome da tabela *<input autoFocus required maxLength={100} value={createForm.name} onChange={event => setCreateForm(previous => ({ ...previous, name: event.target.value }))} placeholder="Ex.: Cadastro de pontes"/></label>
        <label>Colunas (uma por linha, formato nome:tipo)<textarea rows={7} value={createForm.columns} onChange={event => setCreateForm(previous => ({ ...previous, columns: event.target.value }))}/></label>
        <p className="info-text">Tipos aceitos: texto, decimal, inteiro e booleano. Exemplo: vao_m:decimal.</p>
        <div className="modal-actions"><Button type="button" onClick={() => setCreating(false)}><X size={14}/>Cancelar</Button><Button type="submit" variant="primary" disabled={saving}><Plus size={14}/>Criar tabela</Button></div>
      </form>
    </Modal>
    <Modal wide open={gridTable !== null} onClose={() => setGridTable(null)} title={`Editar planilha · ${gridTable?.name ?? ''}`} description="Edite as células diretamente na grade, como em uma planilha. Adicione linhas e colunas e salve as alterações.">
      <div className="spreadsheet-toolbar"><span>{gridRows.length} linhas · {fields.length} colunas</span><div><Button onClick={addGridRow}><Plus size={13}/>Adicionar linha</Button><label className="spreadsheet-add-column"><input value={newColumn} onChange={event => setNewColumn(event.target.value)} placeholder="Nome da coluna"/><Button onClick={addGridColumn}><Columns3 size={13}/>Adicionar coluna</Button></label></div></div>
      <div className="spreadsheet-editor-wrap"><table className="spreadsheet-editor"><thead><tr><th>#</th>{fields.map(field => <th key={field}><span>{field}</span><button type="button" title={`Excluir coluna ${field}`} onClick={() => removeGridColumn(field)}><X size={12}/></button></th>)}<th>Ações</th></tr></thead><tbody>{gridRows.map((row, rowIndex) => <tr key={rowIndex}><td>{rowIndex + 1}</td>{fields.map(field => <td key={field}><input aria-label={`Linha ${rowIndex + 1}, ${field}`} value={String(row[field] ?? '')} onChange={event => updateCell(rowIndex, field, event.target.value)} onKeyDown={event => { if (event.key === 'Enter') { const next = event.currentTarget.closest('td')?.nextElementSibling?.querySelector('input') as HTMLInputElement | null; next?.focus(); } }}/></td>)}<td><button type="button" className="spreadsheet-delete-row" title="Excluir linha" onClick={() => setGridRows(previous => previous.filter((_, index) => index !== rowIndex))}><Trash2 size={13}/></button></td></tr>)}</tbody></table>{gridRows.length === 0 && <EmptyState title="Tabela sem registros" description="Adicione uma linha para começar a preencher os dados."/>}</div>
      <div className="modal-actions"><Button onClick={() => setGridTable(null)}><X size={14}/>Cancelar</Button><Button variant="primary" onClick={() => void saveGrid()} disabled={saving}><Save size={14}/>Salvar alterações</Button></div>
    </Modal>
    <Modal open={deleting !== null} onClose={() => setDeleting(null)} title="Excluir tabela" description={`Tem certeza de que deseja excluir "${deleting?.name ?? ''}"? Todos os registros dessa tabela serão removidos da base local. Esta ação não pode ser desfeita.`}>
      <div className="modal-actions"><Button onClick={() => setDeleting(null)}><X size={14}/>Cancelar</Button><Button variant="danger" onClick={() => void deleteTable()} disabled={saving}><Trash2 size={14}/>Excluir definitivamente</Button></div>
    </Modal>
    <Modal open={editing !== null} onClose={() => setEditing(null)} title="Propriedades da tabela" description="Altere o nome e a descrição da tabela.">
      <form className="form-stack" onSubmit={event => { event.preventDefault(); void save(); }}>
        <label>Nome da tabela *<input autoFocus required maxLength={100} value={form.name} onChange={event => setForm(previous => ({ ...previous, name: event.target.value }))}/></label>
        <label>Descrição<textarea rows={3} value={form.description} onChange={event => setForm(previous => ({ ...previous, description: event.target.value }))}/></label>
        <div className="modal-actions"><Button type="button" onClick={() => setEditing(null)}><X size={14}/>Cancelar</Button><Button type="submit" variant="primary" disabled={saving}><Save size={14}/>Salvar alterações</Button></div>
      </form>
    </Modal>
  </>;
}
