import { useMemo, useState, type ClipboardEvent } from 'react';
import * as XLSX from 'xlsx';
import { toast } from 'sonner';
import { Pencil, Save, X, Table2, Plus, Trash2, Rows3, Columns3 } from 'lucide-react';
import { useDemo } from './cio-context';
import { Button, Modal, EmptyState } from './cio-ui';
import { formatNumber, type EngineeringTable, type EngineeringColumn, type RecordRow } from '@/lib/cio-model';
export function CatalogPage() {
  const demo = useDemo();
  const { tables, setTables } = demo;
  const [editing, setEditing] = useState<EngineeringTable | null>(null);
  const [creating, setCreating] = useState(false);
  const [gridTable, setGridTable] = useState<EngineeringTable | null>(null);
  const [gridRows, setGridRows] = useState<RecordRow[]>([]);
  const [deleting, setDeleting] = useState<EngineeringTable | null>(null);
  const [form, setForm] = useState({ name: '', description: '' });
  const [createName, setCreateName] = useState('');
  const [createGrid, setCreateGrid] = useState<string[][]>(() => Array.from({ length: 20 }, () => Array(8).fill('')));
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
  const exportSpreadsheet = async (fileName: string, matrix: string[][], existingPath?: string): Promise<string | null> => {
    const workbook = XLSX.utils.book_new();
    const worksheet = XLSX.utils.aoa_to_sheet(matrix);
    const sheetName = [...fileName].map(character => '\\/?*[]:'.includes(character) ? ' ' : character).join('').slice(0, 31) || 'Planilha';
    XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);
    const base64 = XLSX.write(workbook, { bookType: 'xlsx', type: 'base64' });
    const api = window.pywebview?.api;
    if (!api) { toast.error('O salvamento XLSX está disponível no CIO desktop.'); return null; }
    const result = await api.saveSpreadsheet(`${fileName}.xlsx`, base64, existingPath);
    if (!result.ok || !result.path) {
      if (!result.cancelled) toast.error(result.error || 'Não foi possível salvar o arquivo XLSX.');
      return null;
    }
    return result.path;
  };
  const create = async () => {
    const name = createName.trim();
    if (!name) { toast.error('Informe o nome da tabela.'); return; }
    if (tables.some(table => table.name.toLocaleLowerCase('pt-BR') === name.toLocaleLowerCase('pt-BR'))) { toast.error('Já existe uma tabela com esse nome.'); return; }
    // Planilha livre: A, B, C... são coordenadas de coluna, não campos
    // definidos pelo usuário. A primeira linha é dado normal, nunca cabeçalho.
    const columnCount = createGrid[0]?.length ?? 6;
    const columnName = (index: number) => {
      let n = index + 1;
      let label = '';
      while (n > 0) { const remainder = (n - 1) % 26; label = String.fromCharCode(65 + remainder) + label; n = Math.floor((n - 1) / 26); }
      return label;
    };
    const columns: EngineeringColumn[] = Array.from({ length: columnCount }, (_, index) => ({
      name: columnName(index), data_type: 'text'
    }));
    const rows = createGrid
      .filter(row => row.some(value => value.trim() !== ''))
      .map(row => Object.fromEntries(columns.map((column, index) => [column.name, row[index] ?? ''])));
    const table: EngineeringTable = { id: `local-${Date.now()}`, name, collection: '', description: '', columns: columns as EngineeringColumn[], rows, source: 'LOCAL', status: 'Validada', updated: new Date().toLocaleDateString('pt-BR') };
    const workbookPath = await exportSpreadsheet(name, createGrid);
    if (!workbookPath) return;
    const persisted = await saveTables([table, ...tables], 'Planilha XLSX criada e adicionada ao catálogo.');
    if (persisted) {
      const created = persisted.find(item => item.name === name);
      if (created) {
        localStorage.setItem(`cio-xlsx-path:${created.id}`, workbookPath);
        demo.selectTable(created);
      }
      setCreating(false);
      setCreateName('');
      setCreateGrid(Array.from({ length: 20 }, () => Array(8).fill('')));
    }
  };
  const updateCreateCell = (rowIndex: number, columnIndex: number, value: string) => {
    setCreateGrid(previous => previous.map((row, index) => index === rowIndex ? row.map((cell, col) => col === columnIndex ? value : cell) : row));
  };
  const addCreateRow = () => setCreateGrid(previous => [...previous, Array(previous[0]?.length ?? 6).fill('')]);
  const addCreateColumn = () => setCreateGrid(previous => previous.map(row => [...row, '']));
  const pasteCreateCells = (event: ClipboardEvent<HTMLTableElement>) => {
    const text = event.clipboardData.getData('text/plain');
    if (!text.includes('\t') && !text.includes('\n')) return;
    event.preventDefault();
    const target = event.target as HTMLInputElement;
    const coordinates = target.dataset['cell']?.split(':').map(Number);
    if (!coordinates || coordinates.length !== 2) return;
    const startRow = coordinates[0];
    const startCol = coordinates[1];
    if (startRow === undefined || startCol === undefined) return;
    if (!Number.isInteger(startRow) || !Number.isInteger(startCol) || startRow < 0 || startCol < 0) return;
    const pasted = text.replace(/\r/g, '').split('\n').filter((line, index, all) => line || index < all.length - 1).map(line => line.split('\t'));
    setCreateGrid(previous => {
      const next = previous.map(row => [...row]);
      const firstRow = next[0];
      if (!firstRow) return previous;
      const width = Math.max(firstRow.length, startCol + Math.max(...pasted.map(row => row.length)));
      while (firstRow.length < width) next.forEach(row => row.push(''));
      pasted.forEach((row, offset) => {
        while (next.length <= startRow + offset) next.push(Array(width).fill(''));
        const targetRow = next[startRow + offset];
        if (!targetRow) return;
        row.forEach((value, col) => { targetRow[startCol + col] = value; });
      });
      return next;
    });
  };
  const openGrid = (table: EngineeringTable) => {
    setGridTable(table);
    const columns = table.columns ?? [];
    const isFreeform = columns.length > 0 && columns.every((column, index) => {
      let n = index + 1, label = '';
      while (n > 0) { const remainder = (n - 1) % 26; label = String.fromCharCode(65 + remainder) + label; n = Math.floor(n / 26); }
      return column.name === label;
    });
    const rows = (table.rows ?? []).map(row => ({ ...row }));
    setGridRows(isFreeform && rows.length === 0
      ? Array.from({ length: 20 }, () => Object.fromEntries(columns.map(column => [column.name, ''])))
      : rows);
  };
  const fields = useMemo(() => gridTable?.columns?.map(column => column.name) ?? [...new Set(gridRows.flatMap(row => Object.keys(row).filter(key => !key.startsWith('__'))))], [gridTable, gridRows]);
  const updateCell = (rowIndex: number, field: string, value: string) => {
    setGridRows(previous => previous.map((row, index) => index === rowIndex ? { ...row, [field]: value } : row));
  };
  const pasteGridCells = (event: ClipboardEvent<HTMLTableElement>) => {
    const clipboard = event.clipboardData.getData('text/plain');
    if (!clipboard.includes('\t') && !clipboard.includes('\n')) return;
    const target = event.target as HTMLInputElement;
    const coordinates = target.dataset['cell']?.split(':').map(Number);
    if (!coordinates || coordinates.length !== 2) return;
    const startRow = coordinates[0], startCol = coordinates[1];
    if (startRow === undefined || startCol === undefined || !Number.isInteger(startRow) || !Number.isInteger(startCol) || startRow < 0 || startCol < 0) return;
    event.preventDefault();
    const pasted = clipboard.replace(/\r/g, '').split('\n').filter((line, index, all) => line || index < all.length - 1).map(line => line.split('\t'));
    const columnLetter = (index: number) => {
      let n = index + 1, label = '';
      while (n > 0) { const remainder = (n - 1) % 26; label = String.fromCharCode(65 + remainder) + label; n = Math.floor((n - 1) / 26); }
      return label;
    };
    const freeform = fields.length > 0 && fields.every((field, index) => field === columnLetter(index));
    const requiredWidth = Math.max(fields.length, startCol + Math.max(...pasted.map(row => row.length)));
    const nextFields = Array.from({ length: requiredWidth }, (_, index) => fields[index] ?? (freeform ? columnLetter(index) : `Coluna ${index + 1}`));
    if (nextFields.length > fields.length) {
      const addedColumns = nextFields.slice(fields.length).map(name => ({ name, data_type: 'text' as const }));
      setGridTable(previous => previous ? { ...previous, columns: [...(previous.columns ?? fields.map(name => ({ name, data_type: 'text' as const }))), ...addedColumns] } : previous);
    }
    setGridRows(previous => {
      const next = previous.map(row => ({ ...row }));
      while (next.length < startRow + pasted.length) next.push(Object.fromEntries(nextFields.map(field => [field, ''])));
      pasted.forEach((line, rowOffset) => line.forEach((value, colOffset) => {
        const rowIndex = startRow + rowOffset, field = nextFields[startCol + colOffset];
        const row = next[rowIndex];
        if (row && field) row[field] = value;
      }));
      return next;
    });
  };
  const addGridRow = () => {
    if (!gridTable) return;
    setGridRows(previous => [...previous, Object.fromEntries(fields.map(field => [field, '']))]);
  };
  const addGridColumn = () => {
    if (!gridTable) return;
    const columnName = (index: number) => {
      let n = index + 1, label = '';
      while (n > 0) { const remainder = (n - 1) % 26; label = String.fromCharCode(65 + remainder) + label; n = Math.floor((n - 1) / 26); }
      return label;
    };
    const name = columnName(fields.length);
    setGridTable(previous => previous ? { ...previous, columns: [...(previous.columns ?? fields.map(field => ({ name: field, data_type: 'text' as const }))), { name, data_type: 'text' }] } : previous);
    setGridRows(previous => previous.map(row => ({ ...row, [name]: '' })));
  };
  const removeGridColumn = (field: string) => {
    if (!gridTable) return;
    if (fields.length <= 1) { toast.error('A tabela precisa manter pelo menos uma coluna.'); return; }
    setGridTable(previous => previous ? { ...previous, columns: (previous.columns ?? fields.map(name => ({ name, data_type: 'text' as const }))).filter(column => column.name !== field) } : previous);
    setGridRows(previous => previous.map(row => { const copy = { ...row }; delete copy[field]; return copy; }));
  };
  const saveGrid = async () => {
    if (!gridTable) return;
    const columns = (gridTable.columns ?? fields.map(name => ({ name, data_type: 'text' as const }))).map(column => ({ ...column }));
    const allGridRows: RecordRow[] = gridRows.map(row => ({
      ...Object.fromEntries(columns.map(column => {
        const raw = row[column.name] ?? '';
        if ((column.data_type === 'decimal' || column.data_type === 'integer') && String(raw).trim() !== '') {
          const parsed = Number(String(raw).replace(',', '.'));
          return [column.name, Number.isFinite(parsed) ? parsed : String(raw)];
        }
        return [column.name, raw];
      })),
      ...(row['__record_id'] ? { __record_id: row['__record_id'] } : {}),
      ...(row['__work_type'] ? { __work_type: row['__work_type'] } : {}),
      ...(row['__record_updated'] ? { __record_updated: row['__record_updated'] } : {}),
    }));
    // Não transformar linhas vazias da grade em registros vazios no catálogo/análise.
    const rows: RecordRow[] = allGridRows.filter(row => columns.some(column => String(row[column.name] ?? '').trim() !== ''));
    const updated = { ...gridTable, columns, rows, updated: new Date().toLocaleDateString('pt-BR') };
    const columnLetter = (index: number) => {
      let n = index + 1, label = '';
      while (n > 0) { const remainder = (n - 1) % 26; label = String.fromCharCode(65 + remainder) + label; n = Math.floor((n - 1) / 26); }
      return label;
    };
    const isFreeformGrid = columns.length > 0 && columns.every((column, index) => column.name === columnLetter(index));
    const matrix = [
      ...(isFreeformGrid ? [] : [columns.map(column => column.name)]),
      ...allGridRows.map(row => columns.map(column => String(row[column.name] ?? '')))
    ];
    const existingPath = localStorage.getItem(`cio-xlsx-path:${updated.id}`) ?? undefined;
    const workbookPath = await exportSpreadsheet(updated.name, matrix, existingPath);
    if (!workbookPath) return;
    localStorage.setItem(`cio-xlsx-path:${updated.id}`, workbookPath);
    const next = tables.map(table => table.id === updated.id ? updated : table);
    const persisted = await saveTables(next, 'Planilha XLSX e catálogo local atualizados.');
    if (persisted) setGridTable(persisted.find(table => table.id === updated.id) ?? updated);
  };
  const deleteTable = async () => {
    if (!deleting) return;
    const removed = await demo.removeTables([deleting.id]);
    if (removed) {
      toast.success('Tabela excluída da base local.');
      setDeleting(null);
    } else {
      toast.error('Não foi possível excluir a tabela da base local.');
    }
  };

  return <>
    <section className="catalog-panel catalog-simple-panel">
      <div className="catalog-simple-heading">
        <div><Table2 size={18}/><h2>Tabelas de engenharia</h2></div>
        <div className="catalog-simple-actions"><span>{formatNumber(tables.length)} tabelas</span><Button variant="primary" onClick={() => { setCreateName(''); setCreateGrid(Array.from({ length: 20 }, () => Array(8).fill(''))); setCreating(true); }}><Plus size={15}/>Criar tabela</Button></div>
      </div>
      {tables.length === 0 ? <EmptyState title="Nenhuma tabela cadastrada" description="Crie uma tabela ou importe uma planilha."><Button variant="primary" onClick={() => setCreating(true)}><Plus size={15}/>Criar primeira tabela</Button></EmptyState> : <div className="catalog-table-wrap">
        <table className="catalog-table catalog-simple-table">
          <thead><tr><th>Nome da tabela</th><th className="numeric">Registros</th><th>Última atualização</th><th className="actions-cell">Ações</th></tr></thead>
          <tbody>{tables.map(table => <tr key={table.id}>
            <td><span className="catalog-simple-name"><Table2 size={16}/><strong>{table.name}</strong></span></td>
            <td className="numeric mono">{formatNumber(table.rows.length)}</td>
            <td className="date-cell">{table.updated}</td>
            <td className="actions-cell"><div className="catalog-row-actions"><Button onClick={() => openGrid(table)}><Pencil size={14}/>Editar planilha</Button><Button onClick={() => openEditor(table)}><Rows3 size={14}/>Propriedades</Button><button type="button" className="icon-btn catalog-delete-icon" aria-label={`Excluir tabela ${table.name}`} title="Excluir tabela" onClick={() => setDeleting(table)}><Trash2 size={15}/></button></div></td>
          </tr>)}</tbody>
        </table>
      </div>}
    </section>
    <Modal wide open={creating} onClose={() => setCreating(false)} title="Nova planilha" description="Planilha em branco: clique em qualquer célula e digite. As letras identificam as colunas, como no Excel.">
      <div className="create-sheet-name"><label>Nome da planilha<input autoFocus maxLength={100} value={createName} onChange={event => setCreateName(event.target.value)} placeholder="Ex.: Cadastro de pontes"/></label></div>
      <div className="spreadsheet-toolbar"><span>{Math.max(0, createGrid.length - 1)} linhas · {createGrid[0]?.length ?? 0} colunas</span><div><Button onClick={addCreateRow}><Plus size={13}/>Adicionar linha</Button><Button onClick={addCreateColumn}><Columns3 size={13}/>Adicionar coluna</Button></div></div>
      <div className="spreadsheet-editor-wrap create-spreadsheet-wrap"><table className="spreadsheet-editor create-spreadsheet" onPaste={pasteCreateCells}><thead><tr><th></th>{createGrid[0]?.map((_, index) => <th key={index}>{String.fromCharCode(65 + (index % 26))}</th>)}</tr></thead><tbody>{createGrid.map((row, rowIndex) => <tr key={rowIndex}><td className="sheet-row-number">{rowIndex + 1}</td>{row.map((value, columnIndex) => <td key={columnIndex}><input data-cell={`${rowIndex}:${columnIndex}`} aria-label={`Linha ${rowIndex + 1}, coluna ${columnIndex + 1}`} value={value} onChange={event => updateCreateCell(rowIndex, columnIndex, event.target.value)} onKeyDown={event => { if (event.key === 'Enter' || event.key === 'Tab') { event.preventDefault(); const next = event.currentTarget.closest('td')?.nextElementSibling?.querySelector('input') as HTMLInputElement | null; next?.focus(); } }}/></td>)}</tr>)}</tbody></table></div>
      <p className="info-text">As letras A, B, C... são apenas referências de coluna. Nenhuma linha é reservada para cabeçalho. Você pode colar intervalos copiados do Excel.</p>
      <div className="modal-actions"><Button onClick={() => setCreating(false)}><X size={14}/>Cancelar</Button><Button type="button" variant="primary" onClick={() => void create()} disabled={saving || !createName.trim()}><Plus size={14}/>Criar planilha</Button></div>
    </Modal>
    <Modal wide open={gridTable !== null} onClose={() => setGridTable(null)} title={`Editar planilha · ${gridTable?.name ?? ''}`} description="Edite as células diretamente. Ao salvar, o CIO atualiza o arquivo XLSX e o catálogo local.">
      <div className="spreadsheet-toolbar"><span>{gridRows.length} linhas · {fields.length} colunas</span><div><Button onClick={addGridRow}><Plus size={13}/>Adicionar linha</Button><Button onClick={addGridColumn}><Columns3 size={13}/>Adicionar coluna</Button></div></div>
      <div className="spreadsheet-editor-wrap"><table className="spreadsheet-editor" onPaste={pasteGridCells}><thead><tr><th>#</th>{fields.map(field => <th key={field}><span>{field}</span><button type="button" title={`Excluir coluna ${field}`} onClick={() => removeGridColumn(field)}><X size={12}/></button></th>)}<th>Ações</th></tr></thead><tbody>{gridRows.map((row, rowIndex) => <tr key={rowIndex}><td>{rowIndex + 1}</td>{fields.map(field => <td key={field}><input data-cell={`${rowIndex}:${fields.indexOf(field)}`} aria-label={`Linha ${rowIndex + 1}, ${field}`} value={String(row[field] ?? '')} onChange={event => updateCell(rowIndex, field, event.target.value)} onKeyDown={event => { if (event.key === 'Enter') { const next = event.currentTarget.closest('td')?.nextElementSibling?.querySelector('input') as HTMLInputElement | null; next?.focus(); } }}/></td>)}<td><button type="button" className="spreadsheet-delete-row" title="Excluir linha" onClick={() => setGridRows(previous => previous.filter((_, index) => index !== rowIndex))}><Trash2 size={13}/></button></td></tr>)}</tbody></table>{gridRows.length === 0 && <EmptyState title="Tabela sem registros" description="Adicione uma linha para começar a preencher os dados."/>}</div>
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
