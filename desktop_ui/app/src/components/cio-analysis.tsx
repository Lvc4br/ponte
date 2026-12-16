import { useEffect, useMemo, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { SlidersHorizontal, ChevronUp, ChevronDown, RotateCcw, Table2, ChartNoAxesCombined, Sigma, ArrowUpDown } from 'lucide-react';
import { toast } from 'sonner';
import { useDemo } from './cio-context';
import { Button, IconButton, Badge, DataGrid, EmptyState, Modal } from './cio-ui';
import { fieldLabel, formatNumber, numericValue, normalize, summarize, type RecordRow } from '@/lib/cio-model';

type Dimension = 'span' | 'width';

function findDimensionField(rows: RecordRow[], dimension: Dimension) {
  const fields = [...new Set(rows.flatMap(Object.keys))].filter(field => !field.startsWith('__'));
  const candidates = fields.map(field => {
    const key = normalize(field).replace(/[^a-z0-9]/g, '');
    const isRatio = /(relacao|ratio|proporcao|indice)/.test(key);
    if (isRatio) return { field, score: -1 };
    if (dimension === 'span') {
      if (/^(vao|vaom|span|spanm)$/.test(key)) return { field, score: 100 };
      if (/^(comprimentovao|comprimentovaom|vaoobra|vaodaobra)$/.test(key)) return { field, score: 90 };
      if (/^(vao|span)/.test(key)) return { field, score: 70 };
      if (/vao/.test(key) && !/largura/.test(key)) return { field, score: 40 };
    } else {
      if (/^(largura|larguram|width|widthm)$/.test(key)) return { field, score: 100 };
      if (/^(larguradaobra|larguraobra)$/.test(key)) return { field, score: 90 };
      if (/^(largura|width)/.test(key)) return { field, score: 70 };
    }
    return { field, score: 0 };
  }).filter(item => item.score > 0 && rows.some(row => numericValue(row[item.field]) !== null));
  candidates.sort((a, b) => b.score - a.score);
  return candidates[0]?.field ?? '';
}

function unitForField(field: string) {
  const key = normalize(field);
  if (/(m2|m²|area)/.test(key)) return 'm²';
  if (/(m3|m³|volume)/.test(key)) return 'm³';
  if (/(kg|massa|peso)/.test(key)) return 'kg';
  if (/(mpa|resistencia)/.test(key)) return 'MPa';
  if (/(kn|carga)/.test(key)) return 'kN';
  if (/(mm)/.test(key)) return 'mm';
  if (/(cm)/.test(key)) return 'cm';
  if (/(vao|largura|comprimento|altura|espessura|diametro|profundidade|width|span)/.test(key)) return 'm';
  return '';
}

function quantity(value: number, unit: string) {
  return `${formatNumber(value)}${unit ? ` ${unit}` : ''}`;
}


export function DatasetSelectors() {
  const { tables, selectedId, selectTable } = useDemo();
  return <label className="analysis-table-selector">Tabela para análise
    <select aria-label="Tabela para análise" value={selectedId} onChange={e => {
      const table = tables.find(item => item.id === e.target.value);
      if (table) selectTable(table);
    }}>
      {!selectedId && <option value="">Selecione uma tabela</option>}
      {tables.map(table => <option key={table.id} value={table.id}>{table.name}</option>)}
    </select>
  </label>;
}

export function AnalysisPage() {
  const d = useDemo();
  const { selectedTable, filteredRows, filters, setFilters, filtersOpen, setFiltersOpen, clearAnalysis, workType, setWorkType } = d;
  const rows = selectedTable?.rows ?? [];
  const spanField = useMemo(() => findDimensionField(rows, 'span') || selectedTable?.columns?.map(column => column.name).find(field => /vao|span/i.test(normalize(field))) || '', [selectedTable]);
  const widthField = useMemo(() => findDimensionField(rows, 'width') || selectedTable?.columns?.map(column => column.name).find(field => /largura|width/i.test(normalize(field))) || '', [selectedTable]);
  useEffect(() => {
    setFilters(previous => previous.map((filter, index) => index === 0 && spanField ? { ...filter, field: spanField } : index === 1 && widthField ? { ...filter, field: widthField } : filter));
  }, [spanField, widthField, setFilters]);
  const fields = useMemo(() => [...new Set([...(selectedTable?.columns?.map(column => column.name) ?? []), ...rows.flatMap(Object.keys).filter(field => !field.startsWith('__'))])], [selectedTable]);
  const bridgeTypeOptions = ['Viga biapoiada', 'Viga contínua', 'Laje', 'Seção celular', 'Estaiada', 'Consolos sucessivos'];
  const bridgeTypeField = useMemo(() => fields.find(field => /tipodeponte|tipoponte|tipodeobra|tipoobra|pontetipo/i.test(normalize(field).replace(/[^a-z0-9]/g, ''))) ?? fields.find(field => rows.some(record => bridgeTypeOptions.some(option => normalize(record[field]) === normalize(option)))) ?? '', [fields, rows]);
  const [hidden, setHidden] = useState<string[]>([]);
  const [columnsOpen, setColumnsOpen] = useState(false);
  const [statsOpen, setStatsOpen] = useState(false);
  const [sort, setSort] = useState('');
  const [asc, setAsc] = useState(true);
  const [row, setRow] = useState<RecordRow | null>(null);
  const sorted = useMemo(() => !sort ? filteredRows : [...filteredRows].sort((a, b) => {
    const av = a[sort] ?? '';
    const bv = b[sort] ?? '';
    return (typeof av === 'number' && typeof bv === 'number' ? av - bv : String(av).localeCompare(String(bv), 'pt-BR', { numeric: true })) * (asc ? 1 : -1);
  }), [filteredRows, sort, asc]);

  const dimensionFilters = [
    { label: 'Vão', field: spanField, filter: filters[0] ?? { field: '', min: '', max: '' }, tone: 'span' },
    { label: 'Largura', field: widthField, filter: filters[1] ?? { field: '', min: '', max: '' }, tone: 'width' },
  ];
  const activeFilters = dimensionFilters.filter(item => item.field && (item.filter.min !== '' || item.filter.max !== ''));
  const activeCount = activeFilters.length + (workType ? 1 : 0);
  const errors = dimensionFilters.some(item => {
    if (item.filter.min === '' || item.filter.max === '') return false;
    const min = numericValue(item.filter.min);
    const max = numericValue(item.filter.max);
    return min !== null && max !== null && min > max;
  });

  const updateDimension = (index: number, key: 'min' | 'max', value: string, field: string) => {
    setFilters(previous => previous.map((filter, i) => i === index ? { ...filter, field, [key]: value } : filter));
  };
  const clearDimension = (index: number) => {
    setFilters(previous => previous.map((filter, i) => i === index ? { field: dimensionFilters[index]?.field ?? '', min: '', max: '' } : filter));
  };

  const metricDefinitions = [
    { key: 'viga', label: 'Viga', unit: 'm²', aliases: ['viga'] },
    { key: 'em', label: 'Em', unit: 'm²/m³', aliases: ['em'] },
    { key: 'paf', label: 'Paf', unit: 'kg/m²', aliases: ['paf'] },
    { key: 'pap', label: 'Pap', unit: 'kg/m²', aliases: ['pap'] },
    { key: 'af', label: 'Af', unit: 'm²/m³', aliases: ['af'] },
  ].map(metric => {
    const field = fields.find(candidate => {
      const key = normalize(candidate).replace(/[^a-z0-9]/g, '');
      return metric.aliases.some(alias => key === normalize(alias).replace(/[^a-z0-9]/g, '') || key.startsWith(normalize(alias).replace(/[^a-z0-9]/g, '')));
    }) ?? '';
    return { ...metric, field, stats: field ? summarize(filteredRows, field) : null };
  });

  return <>
    <section className="analysis-filters">
      <div className="filter-panel-header">
        <h2><SlidersHorizontal size={16}/>Filtros da análise{activeCount > 0 && <Badge tone="green">{activeCount} ativos</Badge>}</h2>
        <div>
          <button className="text-link" onClick={clearAnalysis}><RotateCcw size={13}/>Limpar filtros</button>
          <IconButton label={filtersOpen ? 'Recolher filtros' : 'Expandir filtros'} onClick={() => setFiltersOpen(!filtersOpen)}>
            {filtersOpen ? <ChevronUp size={17}/> : <ChevronDown size={17}/>}
          </IconButton>
        </div>
      </div>
      {filtersOpen && <div className="filter-panel-body">
        <div className="dataset-row analysis-dataset-row analysis-selector-pair">
          <DatasetSelectors/>
          <label className="analysis-table-selector">Tipo de ponte<select aria-label="Tipo de ponte" value={workType} onChange={event => setWorkType(event.target.value)}><option value="">Todos os tipos</option>{bridgeTypeOptions.map(value => <option key={value} value={value}>{value}</option>)}</select>{!bridgeTypeField && <small className="dimension-unavailable">A tabela selecionada não possui uma coluna de tipo de ponte reconhecida.</small>}</label>
        </div>
        <div className="numeric-filter-row analysis-dimension-filters">
          {dimensionFilters.map((item, index) => <div className={`numeric-filter dimension-filter dimension-filter--${item.tone} ${item.filter.min !== '' && item.filter.max !== '' && numericValue(item.filter.min) !== null && numericValue(item.filter.max) !== null && numericValue(item.filter.min)! > numericValue(item.filter.max)! ? 'invalid-filter' : ''}`} key={item.tone}>
            <div className="dimension-filter-heading">
              <label htmlFor={`analysis-${item.tone}-min`}>{item.label} <span>(m)</span></label>
              <strong>{item.field ? fieldLabel(item.field) : 'Coluna não encontrada na tabela'}</strong>
            </div>
            <div className="range-inputs">
              <label><small>Mínimo (m)</small><input id={`analysis-${item.tone}-min`} type="text" inputMode="decimal" placeholder="Ex.: 5,00" value={item.filter.min} disabled={!item.field} onChange={e => updateDimension(index, 'min', e.target.value, item.field)}/></label>
              <label><small>Máximo (m)</small><input type="text" inputMode="decimal" placeholder="Ex.: 20,00" value={item.filter.max} disabled={!item.field} onChange={e => updateDimension(index, 'max', e.target.value, item.field)}/></label>
            </div>
            {!item.field && <small className="dimension-unavailable">Esta tabela não possui uma coluna numérica identificada para {item.label.toLowerCase()}.</small>}
            {item.filter.min !== '' && item.filter.max !== '' && numericValue(item.filter.min) !== null && numericValue(item.filter.max) !== null && numericValue(item.filter.min)! > numericValue(item.filter.max)! && <small role="alert">O mínimo deve ser menor ou igual ao máximo.</small>}
            {(item.filter.min !== '' || item.filter.max !== '') && <button className="dimension-clear" onClick={() => clearDimension(index)}>Limpar este filtro</button>}
          </div>)}
        </div>
        <p className="filter-hint">Escolha o tipo de ponte e preencha mínimo e/ou máximo. Os campos coloridos são entradas do engenheiro; a tabela e os resultados são atualizados automaticamente.</p>
      </div>}
      {activeCount > 0 && <div className="active-filters"><span>Aplicados:</span>{activeFilters.map(item => <span className="filter-chip" key={item.label}>{item.label}: {item.filter.min || 'sem mínimo'} a {item.filter.max || 'sem máximo'}</span>)}<button className="text-link" onClick={clearAnalysis}>Limpar todos</button></div>}
      {errors && <div className="inline-error" role="alert">Há um intervalo inválido. Corrija os valores antes de continuar.</div>}
    </section>

    <div className="analysis-summary">
      <div className="summary-result summary-result--count"><span className="summary-icon"><Table2 size={18}/></span><span><small>Registros encontrados</small><strong data-testid="analysis-count">{formatNumber(filteredRows.length)}<em> / {formatNumber(rows.length)}</em></strong></span></div>
      {metricDefinitions.map((metric, index) => <div className={`summary-result ${index % 2 === 0 ? 'summary-result--blue' : 'summary-result--green'}`} key={metric.key}>
        <span className="summary-icon">{index % 2 === 0 ? <Sigma size={18}/> : <ChartNoAxesCombined size={18}/>}</span>
        <span><small>{metric.label} ({metric.unit})</small><strong>{metric.stats ? quantity(metric.stats.average, metric.unit) : '—'}</strong></span>
      </div>)}
      <button className="summary-stats-link" onClick={() => setStatsOpen(true)}>Ver estatísticas<ArrowUpDown size={14}/></button>
    </div>

    <section className="analysis-grid-panel">
      <div className="grid-panel-header">
        <div><Table2 size={16}/><h2>{selectedTable?.name ?? 'Nenhuma tabela selecionada'}</h2><Badge>{filteredRows.length} registros</Badge></div>
        <div className="popover-wrap"><Button onClick={() => setColumnsOpen(!columnsOpen)}><Table2 size={14}/>Colunas<ChevronDown size={12}/></Button>{columnsOpen && <div className="small-menu columns-menu">{fields.map(field => <label key={field} className="check-label"><input type="checkbox" checked={!hidden.includes(field)} onChange={() => {
          if (!hidden.includes(field) && fields.filter(f => !hidden.includes(f)).length <= 1) { toast.error('Mantenha pelo menos uma coluna visível.'); return; }
          setHidden(prev => prev.includes(field) ? prev.filter(f => f !== field) : [...prev, field]);
        }}/>{fieldLabel(field)}</label>)}</div>}</div>
      </div>
      {!selectedTable ? <EmptyState title="Selecione uma tabela para começar" description="Escolha uma tabela importada ou cadastrada para analisar."><Link to="/importar" className="btn btn-primary">Importar dados</Link></EmptyState> : <DataGrid rows={sorted} fields={fields.filter(field => !hidden.includes(field))} sortField={sort} onSort={field => { setAsc(sort === field ? !asc : true); setSort(field); }} onSelect={setRow} selected={row ? String(row['id']) : ''}/>}
      <div className="grid-panel-footer"><span>{activeCount ? 'Dados filtrados' : 'Todos os registros da tabela'} · Clique em uma linha para ver detalhes</span><span>Dados locais <span className="connection-dot"/></span></div>
    </section>

    <Modal wide open={statsOpen} onClose={() => setStatsOpen(false)} title="Estatísticas da análise" description={`${filteredRows.length} registros · mesmos critérios aplicados à tabela`}>
      <div className="preview-grid"><table className="data-grid"><thead><tr><th>Grandeza técnica</th><th>Válidos</th><th>Mínimo</th><th>Máximo</th><th>Média</th><th>Total</th></tr></thead><tbody>{fields.filter(field => filteredRows.some(record => numericValue(record[field]) !== null)).map(field => {
        const stats = summarize(filteredRows, field);
        const unit = unitForField(field);
        return <tr key={field}><td>{fieldLabel(field)}{unit ? ` (${unit})` : ''}</td><td>{stats?.count ?? 0}</td><td>{stats ? quantity(stats.min, unit) : '—'}</td><td>{stats ? quantity(stats.max, unit) : '—'}</td><td>{stats ? quantity(stats.average, unit) : '—'}</td><td>{stats ? quantity(stats.sum, unit) : '—'}</td></tr>;
      })}</tbody></table></div>
      <p className="info-text">Cálculos feitos somente com valores numéricos válidos; campos vazios não são considerados.</p>
    </Modal>
    <Modal open={row !== null} onClose={() => setRow(null)} title="Detalhes do registro" description="Registro da tabela local selecionada.">
      <dl className="record-details">{Object.entries(row ?? {}).filter(([field]) => !field.startsWith('__')).map(([field, value]) => {
        const unit = unitForField(field);
        return <div key={field}><dt>{fieldLabel(field)}</dt><dd>{typeof value === 'number' ? quantity(value, unit) : value}</dd></div>;
      })}</dl>
    </Modal>
  </>;
}
