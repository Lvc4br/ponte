import { useState } from 'react';
import { toast } from 'sonner';
import { Pencil, Save, X, Table2 } from 'lucide-react';
import { useDemo } from './cio-context';
import { Button, Badge, Modal, EmptyState } from './cio-ui';
import { formatNumber, type EngineeringTable } from '@/lib/cio-model';

export function CatalogPage() {
  const demo = useDemo();
  const { tables, setTables } = demo;
  const [editing, setEditing] = useState<EngineeringTable | null>(null);
  const [form, setForm] = useState({ name: '', description: '' });
  const [saving, setSaving] = useState(false);

  const openEditor = (table: EngineeringTable) => {
    setEditing(table);
    setForm({ name: table.name, description: table.description ?? '' });
  };

  const save = async () => {
    if (!editing || !form.name.trim()) {
      toast.error('Informe o nome da tabela.');
      return;
    }
    if (tables.some(table => table.id !== editing.id && table.name.trim().toLocaleLowerCase('pt-BR') === form.name.trim().toLocaleLowerCase('pt-BR'))) {
      toast.error('Já existe uma tabela com esse nome.');
      return;
    }
    setSaving(true);
    const next = tables.map(table => table.id === editing.id
      ? { ...table, name: form.name.trim(), description: form.description.trim(), updated: new Date().toLocaleDateString('pt-BR') }
      : table);
    const result = await demo.persistTables(next);
    setSaving(false);
    if (!result.ok) {
      toast.error(result.error || 'Não foi possível salvar a tabela.');
      return;
    }
    const persisted = result.tables ?? next;
    setTables(persisted);
    if (demo.selectedId === editing.id) {
      const updated = persisted.find(table => table.id === editing.id);
      if (updated) demo.selectTable(updated);
    }
    setEditing(null);
    toast.success('Tabela atualizada na base local.');
  };

  return <>
    <section className="catalog-panel catalog-simple-panel">
      <div className="catalog-simple-heading">
        <div><Table2 size={18}/><h2>Tabelas de engenharia</h2></div>
        <span>{formatNumber(tables.length)} tabelas</span>
      </div>
      {tables.length === 0 ? <EmptyState title="Nenhuma tabela cadastrada" description="As tabelas disponíveis aparecerão aqui."/> : <div className="catalog-table-wrap">
        <table className="catalog-table catalog-simple-table">
          <thead><tr><th>Nome da tabela</th><th className="numeric">Registros</th><th>Última atualização</th><th className="actions-cell">Editar</th></tr></thead>
          <tbody>{tables.map(table => <tr key={table.id}>
            <td><span className="catalog-simple-name"><Table2 size={16}/><strong>{table.name}</strong></span></td>
            <td className="numeric mono">{formatNumber(table.rows.length)}</td>
            <td className="date-cell">{table.updated}</td>
            <td className="actions-cell"><Button size="sm" onClick={() => openEditor(table)}><Pencil size={14}/>Editar</Button></td>
          </tr>)}</tbody>
        </table>
      </div>}
    </section>
    <Modal open={editing !== null} onClose={() => setEditing(null)} title="Editar tabela" description="Altere as informações da tabela selecionada.">
      <form className="form-stack" onSubmit={event => { event.preventDefault(); void save(); }}>
        <label>Nome da tabela *<input autoFocus required maxLength={100} value={form.name} onChange={event => setForm(previous => ({ ...previous, name: event.target.value }))}/></label>
        <label>Descrição<textarea rows={3} value={form.description} onChange={event => setForm(previous => ({ ...previous, description: event.target.value }))}/></label>
        <div className="modal-actions">
          <Button type="button" onClick={() => setEditing(null)}><X size={14}/>Cancelar</Button>
          <Button type="submit" variant="primary" disabled={saving}><Save size={14}/>{saving ? 'Salvando...' : 'Salvar alterações'}</Button>
        </div>
      </form>
    </Modal>
  </>;
}
