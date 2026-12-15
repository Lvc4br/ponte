export type RecordRow = Record<string, string | number>;
export type EngineeringTable = { id: string; name: string; collection: string; description: string; rows: RecordRow[]; updated: string; source: string; status: 'Validada' | 'Revisar' };
export type NumericFilter = { field: string; min: string; max: string };
export const collections = ['Estruturas de concreto', 'Estruturas metálicas', 'Geotecnia e fundações', 'Infraestrutura'];
export const emptyFilters = (): NumericFilter[] => Array.from({ length: 4 }, () => ({ field: '', min: '', max: '' }));
export const normalize = (value: unknown) => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export function numericValue(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value !== 'string' || !value.trim()) return null;
  const clean = value.trim().replace(/\s/g, '');
  const n = Number(clean.includes(',') ? clean.replace(/\./g, '').replace(',', '.') : clean);
  return Number.isFinite(n) ? n : null;
}
export function numericFields(rows: RecordRow[]): string[] {
  const fields = [...new Set(rows.flatMap(Object.keys))];
  return fields.filter(field => {
    const key = normalize(field);
    if (/(^id$|(^|_)id($|_)|codigo|identificador|nome|obra|data|date|secao|section|ano|revisao|numero|quantidade|indice)/.test(key)) return false;
    const technical = /(^|[_\s(])(m|m2|m3|m²|m³|kg|mm|cm|mpa|kn|t)([_\s)]|$)|comprimento|largura|altura|espessura|diametro|volume|area|peso|massa|resistencia|carga|profundidade/.test(key);
    return technical && rows.some(row => numericValue(row[field]) !== null);
  });
}
export function invalidRange(filter: NumericFilter) {
  return !!filter.field && filter.min !== '' && filter.max !== '' && Number(filter.min) > Number(filter.max);
}
export function filterRecords(rows: RecordRow[], query: string, type: string, filters: NumericFilter[]): RecordRow[] {
  return rows.filter(row => {
    if (query && !Object.values(row).some(v => normalize(v).includes(normalize(query)))) return false;
    if (type && row['tipo_obra'] !== type) return false;
    return filters.every(f => {
      if (!f.field || (f.min === '' && f.max === '') || invalidRange(f)) return true;
      const n = numericValue(row[f.field]);
      return n !== null && (f.min === '' || n >= Number(f.min)) && (f.max === '' || n <= Number(f.max));
    });
  });
}
export function summarize(rows: RecordRow[], field: string) {
  const values = rows.map(row => numericValue(row[field])).filter((n): n is number => n !== null);
  if (!values.length) return null;
  const sum = values.reduce((a, b) => a + b, 0);
  return { count: values.length, min: Math.min(...values), max: Math.max(...values), average: sum / values.length, sum };
}
export const formatNumber = (n: number) => new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 }).format(n);
export const fieldLabel = (field: string) => ({ id: 'Código', nome_obra: 'Obra (sintética)', tipo_obra: 'Tipo de obra', elemento: 'Elemento', comprimento_m: 'Comprimento (m)', largura_m: 'Largura (m)', altura_m: 'Altura (m)', volume_m3: 'Volume (m³)', area_m2: 'Área (m²)', peso_kg: 'Peso (kg)', resistencia_mpa: 'Resistência (MPa)', secao: 'Seção' })[field] ?? field.replaceAll('_', ' ');
const tableDefinitions = [
  ['Quantitativos de concreto', 0, 'Volumes e dimensões de elementos estruturais.', 84, 'Validada'],
  ['Pilares e vigas', 0, 'Dimensionamento de pilares e vigas de concreto.', 62, 'Validada'],
  ['Lajes e superfícies', 0, 'Áreas e espessuras de lajes por elemento.', 48, 'Validada'],
  ['Perfis estruturais', 1, 'Geometria e peso de perfis de aço.', 96, 'Validada'],
  ['Ligações metálicas', 1, 'Dimensões técnicas de ligações e chapas.', 38, 'Revisar'],
  ['Consumo de aço', 1, 'Quantitativos de aço por elemento estrutural.', 72, 'Validada'],
  ['Estacas e blocos', 2, 'Dimensões e volumes de fundações profundas.', 54, 'Validada'],
  ['Sondagens de referência', 2, 'Profundidades de camadas de solo sintéticas.', 32, 'Revisar'],
  ['Sapatas isoladas', 2, 'Geometria de fundações superficiais.', 40, 'Validada'],
  ['Terraplenagem', 3, 'Volumes de corte e aterro por trecho.', 68, 'Validada'],
  ['Drenagem e tubulações', 3, 'Comprimentos e dimensões de dispositivos.', 56, 'Validada'],
  ['Pavimentação', 3, 'Áreas e dimensões de camadas de pavimento.', 44, 'Validada'],
] as const;
export function sampleRows(count = 12, seed = 0): RecordRow[] {
  return Array.from({ length: count }, (_, i) => {
    const length = +(3.2 + ((i * 7 + seed) % 24) * .45).toFixed(2);
    const width = +(.2 + (i % 6) * .1).toFixed(2);
    const height = +(2.5 + (i % 5) * .4).toFixed(2);
    return { id: `DEM-${String(i + 1).padStart(3, '0')}`, nome_obra: ['Edifício Aurora · DEMO', 'Ponte do Vale · DEMO', 'Galpão Horizonte · DEMO', 'Residencial Ipê · DEMO'][i % 4] ?? 'Obra DEMO', tipo_obra: ['Edificação', 'Ponte', 'Industrial', 'Edificação'][i % 4] ?? 'Edificação', elemento: ['Pilar', 'Viga', 'Laje', 'Bloco'][i % 4] ?? 'Pilar', comprimento_m: length, largura_m: width, altura_m: height, volume_m3: +(length * width * height).toFixed(2), area_m2: +(length * width).toFixed(2), peso_kg: Math.round(length * width * height * 2400), resistencia_mpa: [25, 30, 35, 40][i % 4] ?? 30, secao: `S${(i % 5) + 1}` };
  });
}
export const createInitialTables = (): EngineeringTable[] => tableDefinitions.map(([name, collection, description, count, status], i) => ({ id: `table-${i + 1}`, name, collection: collections[collection] ?? collections[0]!, description, rows: sampleRows(count, i), updated: `${String(15 - (i % 5)).padStart(2, '0')}/12/2026`, source: i % 3 === 0 ? 'CSV' : 'XLSX', status }));
export const mockService = {
  async importTable(table: EngineeringTable, onProgress: (progress: number) => void) {
    for (const p of [20, 45, 70, 100]) {
      await new Promise(resolve => setTimeout(resolve, 220));
      onProgress(p);
    }
    return table;
  },
};