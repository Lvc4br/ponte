import test from "node:test";
import assert from "node:assert/strict";
import * as XLSX from "xlsx";
import { scanEngineeringTables } from "../src/lib/excel-table-scanner.ts";

function roundTrip(matrix: unknown[][]) {
  const worksheet = XLSX.utils.aoa_to_sheet(matrix);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Engenharia");
  const bytes = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" });
  const loaded = XLSX.read(bytes, { type: "buffer", cellDates: true });
  const sheet = loaded.Sheets["Engenharia"]!;
  const parsed = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1, defval: "", blankrows: true, raw: true
  });
  return { sheet, parsed };
}

test("XLSX real: leitura da matriz alimenta o detector de tabelas", () => {
  const { parsed } = roundTrip([
    ["Vão", "Largura", "Altura"],
    [20, 10, 2],
    [25, 12, 2.5]
  ]);
  const result = scanEngineeringTables(parsed);
  assert.equal(result.tables.length, 1);
  assert.equal(result.tables[0]?.records.length, 2);
});

test("XLSX real: preserva células vazias internas como vazias", () => {
  const { parsed } = roundTrip([
    ["Vão", "Largura", "Altura"],
    [20, "", 2],
    [25, 12, 2.5]
  ]);
  assert.equal(parsed[1]?.[1], "");
  const result = scanEngineeringTables(parsed);
  assert.equal(result.tables.length, 1);
  assert.equal(result.tables[0]?.records[0]?.values["Largura"], null);
});

test("XLSX real: fórmulas permanecem identificáveis para bloqueio seguro", () => {
  const worksheet = XLSX.utils.aoa_to_sheet([
    ["Vão", "Largura", "Altura"],
    [20, 10, 2]
  ]);
  worksheet["C2"] = { t: "n", f: "A2*2", v: 40 };
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Engenharia");
  const bytes = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" });
  const loaded = XLSX.read(bytes, { type: "buffer", cellDates: true });
  const sheet = loaded.Sheets["Engenharia"]!;
  assert.equal(typeof sheet["C2"]?.f, "string");
  assert.equal(sheet["C2"]?.v, 40);
});

test("XLSX real: mesclagens ficam disponíveis como evidência estrutural", () => {
  const worksheet = XLSX.utils.aoa_to_sheet([
    ["Tabela de engenharia", "", ""],
    ["Vão", "Largura", "Altura"],
    [20, 10, 2]
  ]);
  worksheet["!merges"] = [XLSX.utils.decode_range("A1:C1")];
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Engenharia");
  const bytes = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" });
  const loaded = XLSX.read(bytes, { type: "buffer", cellDates: true });
  assert.equal(loaded.Sheets["Engenharia"]?.["!merges"]?.length, 1);
});
