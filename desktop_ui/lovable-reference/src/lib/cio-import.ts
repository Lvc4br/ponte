import { numericValue, type RecordRow } from './cio-model';
export const importTargets = ['id', 'nome_obra', 'tipo_obra', 'elemento', 'comprimento_m', 'largura_m', 'altura_m', 'volume_m3', 'area_m2', 'peso_kg', 'resistencia_mpa', 'secao'];
export const requiredTargets = ['id', 'nome_obra', 'tipo_obra'];
export function validateImport(source: RecordRow[], mapping: Record<string, string>, duplicatePolicy: 'ignore' | 'replace') {
  const mappedTargets = Object.values(mapping).filter(Boolean);
  const missing = requiredTargets.filter(field => !mappedTargets.includes(field));
  const repeated = mappedTargets.filter((field, index) => mappedTargets.indexOf(field) !== index);
  const errors: { row: number; message: string; code: string }[] = [];
  const valid = new Map<string, RecordRow>(); let duplicates = 0;
  source.forEach((sourceRow, i) => {
    const row: RecordRow = {};
    for (const [field, target] of Object.entries(mapping)) if (target) row[target] = sourceRow[field] ?? '';
    const empty = requiredTargets.filter(field => !String(row[field] ?? '').trim());
    const badNumeric = Object.keys(row).filter(field => /_(m|m2|m3|kg|mpa)$/.test(field) && row[field] !== '' && (numericValue(row[field]) === null || (numericValue(row[field]) ?? 0) < 0));
    if (empty.length || badNumeric.length) { errors.push({ row: i + 1, message: empty.length ? 'Falta um campo obrigatório: identificação, nome ou tipo de obra.' : 'Uma dimensão técnica está vazia, inválida ou negativa.', code: empty.length ? 'REQUIRED_FIELD_EMPTY' : 'INVALID_NUMERIC_VALUE' }); return; }
    for (const field of Object.keys(row)) if (/_(m|m2|m3|kg|mpa)$/.test(field) && row[field] !== '') row[field] = numericValue(row[field]) ?? '';
    const id = String(row['id']);
    if (valid.has(id)) { duplicates++; if (duplicatePolicy === 'replace') valid.set(id, row); } else valid.set(id, row);
  });
  return { rows: [...valid.values()], errors, duplicates, missing, repeated };
}