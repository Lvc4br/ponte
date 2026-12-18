import test from "node:test";
import assert from "node:assert/strict";
import { consolidateCompatibleTables, scanEngineeringTables } from "../src/lib/excel-table-scanner.ts";

test("identifica tabela simples de engenharia", () => {
  const result = scanEngineeringTables([
    ["Vão", "Largura", "Altura"],
    [20, 10, 2],
    [25, 12, 2.5]
  ]);
  assert.equal(result.tables.length, 1);
  assert.equal(result.tables[0]?.state, "confirmed");
  assert.equal(result.tables[0]?.records.length, 2);
});

test("não divide tabela por linha vazia interna", () => {
  const result = scanEngineeringTables([
    ["Vão", "Largura", "Altura"],
    [20, 10, 2],
    ["", "", ""],
    [25, 12, 2.5]
  ]);
  assert.equal(result.tables.length, 1);
  assert.equal(result.tables[0]?.records.length, 2);
});

test("reconhece cabeçalho repetido sem separador como continuação", () => {
  const result = scanEngineeringTables([
    ["Vão", "Largura", "Altura"],
    [20, 10, 2],
    ["Vão", "Largura", "Altura"],
    [25, 12, 2.5]
  ]);
  assert.equal(result.tables.length, 1);
  assert.deepEqual(result.tables[0]?.repeatedHeaderRows, [2]);
  assert.equal(result.tables[0]?.records.length, 2);
});

test("consolida cabeçalhos em ordem diferente e abreviação aprovada", () => {
  const result = scanEngineeringTables([
    ["Vão", "Largura", "Altura"],
    [20, 10, 2],
    [25, 12, 2.5],
    ["", "", ""],
    ["Altura", "Vão", "Larg."],
    [3, 30, 14]
  ]);
  assert.equal(result.tables.length, 2);
  const merged = consolidateCompatibleTables(result.tables);
  assert.equal(merged.ok, true);
  assert.deepEqual(merged.table?.headers, ["Vão", "Largura", "Altura"]);
  assert.deepEqual(merged.table?.rows[2], { "Vão": 30, "Largura": 14, "Altura": 3 });
});

test("preserva coluna exclusiva como null, nunca como zero", () => {
  const result = scanEngineeringTables([
    ["Vão", "Largura", "Altura"],
    [20, 10, 2],
    ["", "", "", ""],
    ["Altura", "Vão", "Larg.", "Material"],
    [3, 30, 14, "Concreto"]
  ]);
  const merged = consolidateCompatibleTables(result.tables);
  assert.equal(merged.ok, true);
  assert.equal(merged.table?.rows[0]?.Material, null);
  assert.equal(merged.table?.rows[1]?.Material, "Concreto");
});

test("não une tabelas que compartilham apenas um campo", () => {
  const result = scanEngineeringTables([
    ["Vão", "Largura", "Altura"],
    [20, 10, 2],
    ["", "", ""],
    ["Vão", "Código", "Material"],
    [30, "A01", "Aço"]
  ]);
  assert.equal(result.tables.length, 2);
  assert.equal(consolidateCompatibleTables(result.tables).ok, false);
});

test("mantém cabeçalhos de uma letra como ambíguos", () => {
  const result = scanEngineeringTables([
    ["L", "H", "V"],
    [10, 2, 20],
    [12, 2.5, 25]
  ]);
  assert.equal(result.tables.length, 0);
  assert.equal(result.ambiguousRegions, 1);
});

test("detecta tabelas lado a lado com coluna separadora vazia", () => {
  const result = scanEngineeringTables([
    ["Vão", "Largura", "", "Código", "Material"],
    [20, 10, "", "A01", "Concreto"],
    [25, 12, "", "A02", "Aço"]
  ]);
  assert.equal(result.tables.length, 2);
});

test("trata cabeçalho igual após separador como nova tabela", () => {
  const result = scanEngineeringTables([
    ["Vão", "Largura", "Altura"],
    [20, 10, 2],
    ["", "", ""],
    ["Vão", "Largura", "Altura"],
    [25, 12, 2.5]
  ]);
  assert.equal(result.tables.length, 2);
  assert.equal(consolidateCompatibleTables(result.tables).ok, true);
});

test("reconhece o molde de Serviços Diretos", () => {
  const result = scanEngineeringTables([
    ["Serviços Diretos", "M.O.", "Desenho", "Despesa", "K"],
    ["QG34", 2050, 125, 1.05, 1.5],
    ["QG35", 1800, 100, 1.2, 1.4]
  ]);
  assert.equal(result.tables.length, 1);
  assert.equal(result.tables[0]?.state, "confirmed");
  assert.equal(result.tables[0]?.records.length, 2);
});

test("bloqueia consolidação quando unidades declaradas divergem", () => {
  const result = scanEngineeringTables([
    ["Vão (m)", "Largura (m)", "Altura (m)"],
    [20, 10, 2],
    ["", "", ""],
    ["Altura (m)", "Vão (m)", "Largura (cm)"],
    [3, 30, 1400]
  ]);
  assert.equal(result.tables.length, 2);
  assert.equal(consolidateCompatibleTables(result.tables).ok, false);
});


test("não ignora conteúdo textual fora da tabela reconhecida", () => {
  const result = scanEngineeringTables([
    ["Relatório de engenharia"],
    ["Vão", "Largura", "Altura"],
    [20, 10, 2]
  ]);
  assert.equal(result.tables.length, 1);
  assert.ok(result.unclassifiedRows.includes(0));
});

test("não descarta célula preenchida fora das colunas do cabeçalho", () => {
  const result = scanEngineeringTables([
    ["Vão", "Largura", "Altura", ""],
    [20, 10, 2, "Observação que não pode sumir"]
  ]);
  assert.equal(result.tables.length, 1);
  assert.ok(result.unclassifiedRows.includes(1));
});


test("separa tabelas lado a lado sem coluna vazia usando cabeçalho-âncora repetido", () => {
  const result = scanEngineeringTables([
    ["Código", "Vão", "Código", "Largura"],
    ["A01", 20, "B01", 10],
    ["A02", 25, "B02", 12]
  ]);
  assert.equal(result.tables.length, 2);
  assert.deepEqual(result.tables.map(table => table.headers), [
    ["Código", "Vão"],
    ["Código", "Largura"]
  ]);
  assert.deepEqual(result.tables.map(table => table.records.length), [2, 2]);
});


test("bloqueia equivalência quando unidades aparecem como sufixo sem parênteses", () => {
  const result = scanEngineeringTables([
    ["Vão m", "Largura m", "Altura m"],
    [20, 10, 2],
    ["", "", ""],
    ["Altura m", "Vão m", "Largura cm"],
    [3, 30, 1400]
  ]);
  assert.equal(result.tables.length, 2);
  assert.equal(consolidateCompatibleTables(result.tables).ok, false);
});

test("preserva registros idênticos como ocorrências distintas", () => {
  const result = scanEngineeringTables([
    ["Vão", "Largura", "Altura"],
    [20, 10, 2],
    [20, 10, 2]
  ]);
  const consolidated = consolidateCompatibleTables(result.tables);
  assert.equal(consolidated.ok, true);
  assert.equal(consolidated.table?.rows.length, 2);
  assert.equal(consolidated.table?.sourceRows.length, 2);
});


test("normaliza notação de unidades quadradas sem confundir com metros lineares", () => {
  const sameUnit = scanEngineeringTables([
    ["Área (m²)", "Vão (m)", "Altura (m)"],
    [200, 20, 2],
    ["", "", ""],
    ["Altura m", "Área m2", "Vão m"],
    [3, 300, 30]
  ]);
  assert.equal(sameUnit.tables.length, 2);
  assert.equal(consolidateCompatibleTables(sameUnit.tables).ok, true);

  const differentUnit = scanEngineeringTables([
    ["Área (m²)", "Vão (m)", "Altura (m)"],
    [200, 20, 2],
    ["", "", ""],
    ["Altura m", "Área m", "Vão m"],
    [3, 300, 30]
  ]);
  assert.equal(consolidateCompatibleTables(differentUnit.tables).ok, false);
});


test("reconhece M.O. e Mão de Obra como variações do mesmo campo", () => {
  const result = scanEngineeringTables([
    ["Serviços Diretos", "M.O.", "Desenho"],
    ["QG34", 2050, 125],
    ["", "", ""],
    ["Desenho", "Mão de Obra", "Serviços Diretos"],
    [150, 2100, "QG35"]
  ]);
  assert.equal(result.tables.length, 2);
  const consolidated = consolidateCompatibleTables(result.tables);
  assert.equal(consolidated.ok, true);
  assert.deepEqual(consolidated.table?.headers, ["Serviços Diretos", "M.O.", "Desenho"]);
  assert.equal(consolidated.table?.rows[1]?.["M.O."], 2100);
});


test("alinha cabeçalhos técnicos idênticos como EM em posições diferentes", () => {
  const result = scanEngineeringTables([
    ["EM", "AF", "PAP"],
    [1.1, 2.2, 3.3],
    [1.2, 2.3, 3.4],
    ["", "", ""],
    ["PAP", "EM", "AF"],
    [4.4, 5.5, 6.6]
  ]);
  assert.equal(result.tables.length, 2);
  const consolidated = consolidateCompatibleTables(result.tables);
  assert.equal(consolidated.ok, true);
  assert.deepEqual(consolidated.table?.rows[2], {
    EM: 5.5,
    AF: 6.6,
    PAP: 4.4
  });
});


test("mantém a referência exata da tabela e da linha de origem", () => {
  const result = scanEngineeringTables([
    ["Vão", "Largura", "Altura"],
    [20, 10, 2],
    [25, 12, 2.5]
  ]);
  const consolidated = consolidateCompatibleTables(result.tables);
  assert.deepEqual(consolidated.table?.sourceRows, [
    { tableId: "table-r1-c1", row: 1 },
    { tableId: "table-r1-c1", row: 2 }
  ]);
});
