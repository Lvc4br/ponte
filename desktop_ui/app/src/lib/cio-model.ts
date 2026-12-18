export type RecordRow = Record<string, string | number | null>;
export type EngineeringColumn = { name: string; data_type: "text" | "integer" | "decimal" | "boolean"; required?: boolean };
export type EngineeringTable = { id: string; name: string; collection: string; description: string; rows: RecordRow[]; columns?: EngineeringColumn[]; updated: string; source: string; status: "Validada" | "Revisar" };
export type NumericFilter = { field: string; min: string; max: string };
export const collections = ["Estruturas de concreto", "Estruturas metálicas", "Geotecnia e fundações", "Infraestrutura"];
export const emptyFilters = (): NumericFilter[] => Array.from({ length: 4 }, () => ({ field: "", min: "", max: "" }));
export const normalize = (value: unknown) => String(value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
export function numericValue(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value !== "string" || !value.trim()) return null;
  const clean = value.trim().replace(/\s/g, "");
  const n = Number(clean.includes(",") ? clean.replace(/\./g, "").replace(",", ".") : clean);
  return Number.isFinite(n) ? n : null;
}
export function numericFields(rows: RecordRow[]): string[] {
  const fields = [...new Set(rows.flatMap(Object.keys))];
  return fields.filter(field => {
    if (field.startsWith("__")) return false;
    const key = normalize(field);
    if (/(^id$|(^|_)id($|_)|codigo|identificador|nome|obra|data|date|secao|section|ano|revisao|numero|quantidade|indice)/.test(key)) return false;
    const technical = /(^|[_\s(])(m|m2|m3|m²|m³|kg|mm|cm|mpa|kn|t)([_\s)]|$)|comprimento|largura|altura|espessura|diametro|volume|area|peso|massa|resistencia|carga|profundidade/.test(key);
    return technical && rows.some(row => numericValue(row[field]) !== null);
  });
}
export function invalidRange(filter: NumericFilter) {
  if (!filter.field || filter.min === "" || filter.max === "") return false;
  const min = numericValue(filter.min);
  const max = numericValue(filter.max);
  return min !== null && max !== null && min > max;
}
export function filterRecords(rows: RecordRow[], query: string, type: string, filters: NumericFilter[]): RecordRow[] {
  return rows.filter(row => {
    if (query && !Object.entries(row).filter(([key]) => !key.startsWith("__")).some(([, value]) => normalize(value).includes(normalize(query)))) return false;
    if (type) { const fields = Object.keys(row).filter(key => !key.startsWith("__")); const typeField = fields.find(key => /tipodeponte|tipoponte|tipodeobra|tipoobra|pontetipo/i.test(normalize(key).replace(/[^a-z0-9]/g, ""))) ?? fields.find(key => fields.some(field => normalize(row[field]) === normalize(type))); if (typeField && normalize(row[typeField]) !== normalize(type)) return false; }
    return filters.every(filter => {
      if (!filter.field || (filter.min === "" && filter.max === "")) return true;
      const value = numericValue(row[filter.field]);
      if (value === null) return false;
      const min = filter.min === "" ? null : numericValue(filter.min);
      const max = filter.max === "" ? null : numericValue(filter.max);
      if (filter.min !== "" && min === null) return false;
      if (filter.max !== "" && max === null) return false;
      if (min !== null && max !== null && min > max) return true;
      return (min === null || value >= min) && (max === null || value <= max);
    });
  });
}
export function summarize(rows: RecordRow[], field: string) {
  const values = rows.map(row => numericValue(row[field])).filter((n): n is number => n !== null);
  if (!values.length) return null;
  const sum = values.reduce((a, b) => a + b, 0);
  return { count: values.length, min: Math.min(...values), max: Math.max(...values), average: sum / values.length, sum };
}
export const formatNumber = (n: number) => new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 }).format(n);
export const fieldLabel = (field: string) => ({
  id: "Código", nome_obra: "Obra", tipo_obra: "Tipo de obra", elemento: "Elemento",
  comprimento_m: "Comprimento (m)", largura_m: "Largura (m)", altura_m: "Altura (m)",
  volume_m3: "Volume (m³)", area_m2: "Área (m²)", peso_kg: "Peso (kg)",
  resistencia_mpa: "Resistência (MPa)", secao: "Seção", tipo_ponte: "Tipo de ponte", vao_m: "Vão (m)",
}[field] ?? field.replaceAll("_", " "));
