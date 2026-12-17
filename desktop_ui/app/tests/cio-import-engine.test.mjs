import test from 'node:test';
import assert from 'node:assert/strict';

import {
  detectWorksheetTables,
  detectWorkbookTables,
  consolidateDetectedTables,
  suggestHeaderMatches,
  preserveUnclassifiedWorksheetContent,
} from '../src/lib/cio-import-engine.ts';

function table(id, sheetName, headers, rows) {
  return {
    id,
    sheetName,
    headerRow: 0,
    startColumn: 0,
    endColumn: headers.length - 1,
    endRow: rows.length,
    headers,
    rows: rows.map(values => Object.fromEntries(headers.map((header, index) => [header, values[index] ?? null]))),
    duplicateHeaders: [],
  };
}

test('UNITÁRIO: cabeçalhos iguais ignoram caixa, acentos e espaços', () => {
  const result = consolidateDetectedTables([
    table('a', 'Aba1', ['Vão (m)', 'Obra'], [[120, 'Ponte A']]),
    table('b', 'Aba2', ['OBRA', 'VAO (M)'], [['Ponte B', 80]]),
  ]);

  assert.equal(result.columns.length, 2);
  assert.deepEqual(result.rows[1], {
    'Vão (m)': 80,
    Obra: 'Ponte B',
    __source_sheet: 'Aba2',
    __source_table: 'b',
  });
});

test('UNITÁRIO: coluna exclusiva é adicionada ao esquema consolidado', () => {
  const result = consolidateDetectedTables([
    table('a', 'Aba1', ['Obra', 'Vão'], [['Ponte A', 120]]),
    table('b', 'Aba2', ['Obra', 'Material'], [['Ponte B', 'Concreto']]),
  ]);

  assert.deepEqual(result.columns, ['Obra', 'Vão', 'Material']);
  assert.equal(result.rows[0].Material, null);
  assert.equal(result.rows[1].Vão, null);
});

test('INTEGRIDADE: campos ausentes permanecem nulos, nunca viram zero', () => {
  const result = consolidateDetectedTables([
    table('a', 'Aba1', ['Obra', 'Vão', 'Largura'], [['Ponte A', 0, null]]),
    table('b', 'Aba2', ['Obra'], [['Ponte B']]),
  ]);

  assert.equal(result.rows[0].Vão, 0);
  assert.equal(result.rows[0].Largura, null);
  assert.equal(result.rows[1].Vão, null);
  assert.equal(result.rows[1].Largura, null);
});

test('INTEGRIDADE: registros distintos não são unidos por compartilhar Obra', () => {
  const result = consolidateDetectedTables([
    table('a', 'Aba1', ['Obra', 'Vão'], [['Ponte Central', 120]]),
    table('b', 'Aba2', ['Obra', 'Largura'], [['Ponte Central', 12]]),
  ]);

  assert.equal(result.rows.length, 2);
  assert.equal(result.rows[0].Largura, null);
  assert.equal(result.rows[1].Vão, null);
});

test('SEGURANÇA: cabeçalhos parecidos geram sugestão, não união automática', () => {
  const suggestions = suggestHeaderMatches(['Vão', 'Vão livre']);
  const result = consolidateDetectedTables([
    table('a', 'Aba1', ['Vão'], [[120]]),
    table('b', 'Aba2', ['Vão livre'], [[115]]),
  ]);

  assert.equal(suggestions.length, 1);
  assert.deepEqual(result.columns, ['Vão', 'Vão livre']);
});

test('SEGURANÇA: cabeçalhos duplicados são preservados com aviso', () => {
  const duplicated = {
    ...table('a', 'Aba1', ['Obra', 'Vão (m)', 'Vão (m) (2)'], [['Ponte A', 120, 121]]),
    duplicateHeaders: ['Vão (m)'],
  };
  const result = consolidateDetectedTables([duplicated]);

  assert.ok(result.warnings.some(warning => warning.includes('cabeçalhos duplicados')));
  assert.deepEqual(result.columns, ['Obra', 'Vão (m)', 'Vão (m) (2)']);
  assert.equal(result.rows[0]['Vão (m) (2)'], 121);
});

test('DETECÇÃO: encontra duas tabelas lado a lado separadas por coluna vazia', () => {
  const matrix = [
    ['Obra', 'Vão', null, 'Obra', 'Largura'],
    ['Ponte A', 120, null, 'Ponte B', 12],
    ['Ponte C', 90, null, 'Ponte D', 10],
  ];
  const tables = detectWorksheetTables('Estruturas', matrix);

  assert.equal(tables.length, 2);
  assert.deepEqual(tables.map(item => item.rows.length), [2, 2]);
});

test('DETECÇÃO: encontra tabelas empilhadas na mesma aba', () => {
  const matrix = [
    ['Obra', 'Vão'],
    ['Ponte A', 120],
    [null, null],
    ['Obra', 'Largura', 'Material'],
    ['Ponte B', 12, 'Concreto'],
  ];
  const tables = detectWorksheetTables('Estruturas', matrix);

  assert.equal(tables.length, 2);
  assert.equal(tables[0].rows.length, 1);
  assert.equal(tables[1].rows.length, 1);
});

test('DETECÇÃO: percorre todas as abas da pasta de trabalho', () => {
  const sheets = [
    { name: 'Concreto', matrix: [['Obra', 'Vão'], ['Ponte A', 120]] },
    { name: 'Aço', matrix: [['Obra', 'Largura'], ['Ponte B', 12]] },
  ];
  const tables = detectWorkbookTables(sheets);

  assert.equal(tables.length, 2);
  assert.deepEqual(tables.map(item => item.sheetName), ['Concreto', 'Aço']);
});

test('DETECÇÃO: não inventa tabela em planilha vazia ou sem evidência', () => {
  assert.deepEqual(detectWorksheetTables('Vazia', []), []);
  assert.deepEqual(detectWorksheetTables('Notas', [
    ['Relatório de estruturas'],
    ['Emitido em', 'dezembro'],
  ]), []);
});

test('CONSOLIDAÇÃO: mantém origem de cada registro', () => {
  const result = consolidateDetectedTables([
    table('origem-1', 'Aba Norte', ['Obra', 'Vão'], [['Ponte A', 100]]),
  ]);

  assert.equal(result.rows[0].__source_sheet, 'Aba Norte');
  assert.equal(result.rows[0].__source_table, 'origem-1');
  assert.equal(result.columnSources.Obra[0], 'Aba Norte');
});

test('CONSOLIDAÇÃO: tabela sem linhas não cria registros', () => {
  const result = consolidateDetectedTables([
    table('a', 'Aba1', ['Obra', 'Vão'], []),
  ]);

  assert.deepEqual(result.rows, []);
  assert.deepEqual(result.columns, ['Obra', 'Vão']);
});


test('DETECÇÃO: separa tabelas lado a lado sem coluna vazia quando repetem cabeçalho', () => {
  const matrix = [
    ['Obra', 'Vão', 'Obra', 'Largura'],
    ['Ponte A', 120, 'Ponte B', 12],
    ['Ponte C', 90, 'Ponte D', 10],
  ];
  const tables = detectWorksheetTables('Estruturas', matrix);

  assert.equal(tables.length, 2);
  assert.deepEqual(tables.map(item => item.headers), [
    ['Obra', 'Vão'],
    ['Obra', 'Largura'],
  ]);
  assert.deepEqual(tables.map(item => item.rows.length), [2, 2]);
});


test('IMPORTAÇÃO TOTAL: preserva conteúdo de planilha sem cabeçalho reconhecível', () => {
  const matrix = [
    ['ESTRUTURA ESPECIAL', 'Revisão 02'],
    ['Elemento X', 17, 'Observação livre'],
    ['Elemento Y', null, 'Conferir em campo'],
  ];
  const residual = preserveUnclassifiedWorksheetContent('Dados especiais', matrix, []);
  const result = consolidateDetectedTables(residual);

  assert.equal(result.rows.length, 3);
  assert.equal(result.rows[0]['Dados especiais - Coluna A'], 'ESTRUTURA ESPECIAL');
  assert.equal(result.rows[1]['Dados especiais - Coluna B'], 17);
  assert.equal(result.rows[2]['Dados especiais - Coluna C'], 'Conferir em campo');
  assert.equal(result.rows[2]['Dados especiais - Coluna B'], null);
});

test('IMPORTAÇÃO TOTAL: preserva células fora dos blocos reconhecidos', () => {
  const matrix = [
    ['Obra', 'Vão', null, 'Nota geral'],
    ['Ponte A', 120, null, 'Conferir desenho'],
    [null, null, null, 'Observação inferior'],
  ];
  const recognized = detectWorksheetTables('Estruturas', matrix);
  const residual = preserveUnclassifiedWorksheetContent('Estruturas', matrix, recognized);

  assert.ok(recognized.length >= 1);
  assert.equal(residual.length, 1);
  assert.equal(residual[0].rows.length, 3);
  assert.equal(residual[0].rows[0]['Estruturas - Coluna D'], 'Nota geral');
  assert.equal(residual[0].rows[2]['Estruturas - Coluna D'], 'Observação inferior');
});


test('DETECÇÃO: cabeçalho duplicado não é confundido com duas tabelas adjacentes', () => {
  const matrix = [
    ['Obra', 'Vão', 'Vão', 'Largura'],
    ['Ponte A', 120, 118, 12],
    ['Ponte B', 90, 88, 10],
  ];
  const tables = detectWorksheetTables('Estruturas', matrix);

  assert.equal(tables.length, 1);
  assert.deepEqual(tables[0].duplicateHeaders, ['Vão']);
  assert.equal(tables[0].rows.length, 2);
});
