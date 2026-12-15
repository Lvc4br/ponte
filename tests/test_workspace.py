import csv
import sqlite3

import pytest

from app.workspace.exchange import SpreadsheetExchange
from app.workspace.formulas import FormulaEngine, FormulaError
from app.workspace.store import WorkspaceStore


def build_store(tmp_path):
    from app.documents.index import DocumentIndex
    database = tmp_path / "workspace.sqlite3"
    DocumentIndex(database)
    store = WorkspaceStore(database)
    project = store.create_project("Projeto genérico")
    return store, project


def test_projects_tables_columns_and_records_crud(tmp_path):
    store, project = build_store(tmp_path)
    table = store.create_table(project, "Medições")
    store.add_column(table, "Descrição", "text", required=True)
    store.add_column(table, "Quantidade", "decimal", default=0.0)
    record = store.insert_record(table, {"Descrição": "Concreto", "Quantidade": 12.5})
    assert store.list_records(table)[0]["values"] == {"Descrição": "Concreto", "Quantidade": 12.5}
    assert store.update_record(record, {"Quantidade": 15.0})
    assert store.list_records(table)[0]["values"]["Quantidade"] == 15.0
    assert store.delete_record(record)
    assert store.list_records(table) == []


def test_required_and_type_validation(tmp_path):
    store, project = build_store(tmp_path)
    table = store.create_table(project, "Dados")
    store.add_column(table, "Código", "integer", required=True)
    with pytest.raises(ValueError):
        store.insert_record(table, {})
    with pytest.raises(ValueError):
        store.insert_record(table, {"Código": "texto"})


def test_filters_sort_and_pagination(tmp_path):
    store, project = build_store(tmp_path)
    table = store.create_table(project, "Itens")
    store.add_column(table, "Nome")
    store.add_column(table, "Valor", "decimal")
    store.insert_record(table, {"Nome": "Aço", "Valor": 20})
    store.insert_record(table, {"Nome": "Concreto", "Valor": 10})
    result = store.list_records(table, filters={"Nome": {"contains": "con"}}, sort_by="Valor")
    assert [r["values"]["Nome"] for r in result] == ["Concreto"]
    assert store.list_records(table, sort_by="Valor", limit=1)[0]["values"]["Valor"] == 10


def test_delete_column_removes_values_without_touching_other_columns(tmp_path):
    store, project = build_store(tmp_path)
    table = store.create_table(project, "Itens")
    store.add_column(table, "Nome")
    value_column = store.add_column(table, "Preço", "decimal")
    store.insert_record(table, {"Nome": "Item", "Preço": 5})
    assert store.delete_column(value_column)
    assert store.list_records(table)[0]["values"] == {"Nome": "Item"}


def test_cio_catalog_has_no_project_deletion_or_project_storage(tmp_path):
    import sqlite3

    store, _ = build_store(tmp_path)
    table = store.create_table("Tabela")
    store.add_column(table, "Campo")
    store.insert_record(table, {"Campo": "Preservado"})
    assert not store.delete_project(1)
    assert store.list_records(table)[0]["values"]["Campo"] == "Preservado"
    reopened = WorkspaceStore(store.path)
    assert reopened.list_records(table)[0]["values"]["Campo"] == "Preservado"
    with sqlite3.connect(store.path) as db:
        names = {
            row[0] for row in db.execute(
                "SELECT name FROM sqlite_master WHERE type='table'"
            )
        }
        assert "workspace_projects" not in names
        assert "workspace_document_links" not in names
        columns = {row[1] for row in db.execute("PRAGMA table_info(workspace_tables)")}
        assert "project_id" not in columns


def test_formula_engine_supports_math_and_functions():
    engine = FormulaEngine()
    assert engine.evaluate("=Quantidade * Preco", {"Quantidade": 3, "Preco": 2.5}) == 7.5
    assert engine.evaluate("SUM((1, 2, 3))") == 6
    assert engine.evaluate("IF(Valor > 10, ROUND(Valor / 3, 2), 1 / 0)", {"Valor": 12}) == 4


def test_formula_engine_rejects_code_execution():
    engine = FormulaEngine()
    with pytest.raises(FormulaError):
        engine.evaluate("__import__('os').system('echo unsafe')")
    with pytest.raises(FormulaError):
        engine.evaluate("open('arquivo')")
    with pytest.raises(FormulaError):
        engine.evaluate("Unknown + 1")


def test_csv_round_trip(tmp_path):
    store, _ = build_store(tmp_path)
    source = tmp_path / "source.csv"
    source.write_text("Nome,Quantidade\nAço,3\nConcreto,5\n", encoding="utf-8")
    table = SpreadsheetExchange(store).import_csv(source)
    target = tmp_path / "export.csv"
    SpreadsheetExchange(store).export_csv(table, target)
    with target.open(encoding="utf-8-sig", newline="") as stream:
        rows = list(csv.reader(stream))
    assert rows == [["Nome", "Quantidade"], ["Aço", "3"], ["Concreto", "5"]]


def test_xlsx_imports_all_sheets_and_exports(tmp_path):
    from openpyxl import Workbook, load_workbook
    store, _ = build_store(tmp_path)
    source = tmp_path / "source.xlsx"
    workbook = Workbook()
    workbook.active.title = "Resumo"
    workbook.active.append(["Item", "Valor"])
    workbook.active.append(["A", 10])
    detail = workbook.create_sheet("Detalhes")
    detail.append(["Código", "Ativo"])
    detail.append([1, True])
    workbook.save(source)
    exchange = SpreadsheetExchange(store)
    table_ids = exchange.import_xlsx(source)
    assert len(table_ids) == 2
    target = tmp_path / "export.xlsx"
    exchange.export_xlsx(table_ids[0], target)
    exported = load_workbook(target, data_only=True)
    assert exported.active["A2"].value == "A"


def test_rename_column_preserves_existing_values(tmp_path):
    store, project = build_store(tmp_path)
    table = store.create_table(project, "Itens")
    column = store.add_column(table, "Nome")
    store.insert_record(table, {"Nome": "Original"})
    assert store.rename_column(column, "Descrição")
    assert store.list_records(table)[0]["values"] == {"Descrição": "Original"}


def test_relationships_require_matching_column_types_without_project_ownership(tmp_path):
    store, project = build_store(tmp_path)
    first = store.create_table(project, "Projetos")
    second = store.create_table(project, "Tarefas")
    first_key = store.add_column(first, "Código", "integer")
    second_key = store.add_column(second, "Projeto", "integer")
    relation = store.create_relation(
        first, first_key, second, second_key, relation_type="one_to_many"
    )
    assert store.list_relations(project)[0]["id"] == relation
    text_key = store.add_column(second, "Texto", "text")
    with pytest.raises(ValueError):
        store.create_relation(first, first_key, second, text_key)


def test_workspace_additive_schema_preserves_legacy_records_table(tmp_path):
    import sqlite3
    path = tmp_path / "legacy.sqlite3"
    with sqlite3.connect(path) as db:
        db.execute("CREATE TABLE records (id INTEGER PRIMARY KEY, payload TEXT NOT NULL)")
        db.execute("INSERT INTO records(payload) VALUES ('legacy payload')")
    store = WorkspaceStore(path)
    project = store.create_project("Novo")
    assert store.list_projects()[0]["id"] == project
    with sqlite3.connect(path) as db:
        assert db.execute("SELECT payload FROM records").fetchone()[0] == "legacy payload"


def test_document_catalog_remains_separate_from_cio_tables(tmp_path):
    from app.documents.index import DocumentIndex
    from app.documents.scanner import DocumentScanner

    path = tmp_path / "shared.sqlite3"
    index = DocumentIndex(path)
    source = tmp_path / "memorial.txt"
    source.write_text("Memorial", encoding="utf-8")
    document_id = index.index_result(DocumentScanner().scan(source))
    store = WorkspaceStore(path)
    assert not store.link_document(1, document_id)
    assert store.list_project_documents(1) == []
    with sqlite3.connect(path) as db:
        assert db.execute("SELECT COUNT(*) FROM documents").fetchone()[0] == 1


def test_workspace_store_reopens_without_losing_tables_or_records(tmp_path):
    path = tmp_path / "persistent.sqlite3"
    store = WorkspaceStore(path)
    project = store.create_project("Persistente")
    table = store.create_table(project, "Dados")
    store.add_column(table, "Valor", "integer")
    store.insert_record(table, {"Valor": 42})
    reopened = WorkspaceStore(path)
    assert reopened.list_records(table)[0]["values"]["Valor"] == 42


def test_calculated_columns_evaluate_dependencies_and_filter(tmp_path):
    store, project = build_store(tmp_path)
    table = store.create_table(project, "Orçamento")
    store.add_column(table, "Quantidade", "decimal")
    store.add_column(table, "Preço", "decimal")
    store.insert_record(table, {"Quantidade": 3, "Preço": 12.5})
    store.add_column(table, "Total", "decimal", formula="Quantidade * Preço")
    store.add_column(table, "Total com taxa", "decimal", formula="Total * 1.1")
    records = store.list_records(table, filters={"Total": {"gt": 30}})
    assert records[0]["values"]["Total"] == 37.5
    assert records[0]["values"]["Total com taxa"] == 41.25
    with pytest.raises(ValueError):
        store.update_record(records[0]["id"], {"Total": 99})


def test_formula_columns_reject_unknown_references_and_protect_dependencies(tmp_path):
    store, project = build_store(tmp_path)
    table = store.create_table(project, "Dados")
    store.add_column(table, "A", "decimal")
    with pytest.raises(ValueError):
        store.add_column(table, "B", "decimal", formula="Desconhecida + 1")
    b = store.add_column(table, "B", "decimal", formula="A + 1")
    with pytest.raises(ValueError):
        store.rename_column(store.list_columns(table)[0]["id"], "Renomeada")
    assert b


def test_workspace_schema_v1_migrates_additively_to_v2(tmp_path):
    import sqlite3
    path = tmp_path / "migration.sqlite3"
    store = WorkspaceStore(path)
    project = store.create_project("Legado")
    table = store.create_table(project, "Tabela")
    store.add_column(table, "Valor")
    store.insert_record(table, {"Valor": "mantido"})
    with sqlite3.connect(path) as db:
        db.execute("ALTER TABLE workspace_columns DROP COLUMN formula")
        db.execute("UPDATE ponte_schema_version SET version=1 WHERE component='workspace'")
    migrated = WorkspaceStore(path)
    assert migrated.list_records(table)[0]["values"]["Valor"] == "mantido"
    assert migrated.list_columns(table)[0]["formula"] is None


def test_formula_supports_column_names_with_spaces(tmp_path):
    store, project = build_store(tmp_path)
    table = store.create_table(project, "Itens")
    store.add_column(table, "Preço unitário", "decimal")
    store.add_column(table, "Quantidade", "integer")
    store.insert_record(table, {"Preço unitário": 4.5, "Quantidade": 8})
    store.add_column(table, "Total calculado", "decimal",
                     formula="[Preço unitário] * [Quantidade]")
    assert store.list_records(table)[0]["values"]["Total calculado"] == 36


def test_exports_text_as_text_to_prevent_spreadsheet_formula_injection(tmp_path):
    from openpyxl import load_workbook
    store, project = build_store(tmp_path)
    table = store.create_table(project, "Importação")
    store.add_column(table, "Conteúdo", "text")
    store.insert_record(table, {"Conteúdo": "=HYPERLINK(\"https://example.invalid\",\"clique\")"})
    csv_path = tmp_path / "safe.csv"
    xlsx_path = tmp_path / "safe.xlsx"
    exchange = SpreadsheetExchange(store)
    exchange.export_csv(table, csv_path)
    exchange.export_xlsx(table, xlsx_path)
    with csv_path.open(encoding="utf-8-sig", newline="") as stream:
        exported_csv = list(csv.reader(stream))
    assert exported_csv[1][0].startswith("'=")
    workbook = load_workbook(xlsx_path, data_only=False)
    cell = workbook.active["A2"]
    assert cell.data_type == "s"
    assert cell.value.startswith("=")


def test_import_preview_and_duplicate_csv_guard(tmp_path):
    store, _ = build_store(tmp_path)
    source = tmp_path / "dados.csv"
    source.write_text("Nome,Valor\nA,1\n", encoding="utf-8")
    exchange = SpreadsheetExchange(store)
    preview = exchange.preview_csv(source, limit=1)
    assert preview["rows"] == [["Nome", "Valor"], ["A", "1"]]
    exchange.import_csv(source)
    with pytest.raises(ValueError, match="Já existe uma tabela"):
        exchange.import_csv(source)
    assert [table["name"] for table in store.list_tables()] == ["dados"]


def test_xlsx_import_rolls_back_all_sheets_when_one_name_conflicts(tmp_path):
    from openpyxl import Workbook
    store, _ = build_store(tmp_path)
    existing = store.create_table("Conflito")
    source = tmp_path / "multi.xlsx"
    workbook = Workbook()
    workbook.active.title = "Nova"
    workbook.active.append(["Campo"])
    workbook.active.append(["A"])
    conflict = workbook.create_sheet("Conflito")
    conflict.append(["Campo"])
    conflict.append(["B"])
    workbook.save(source)
    with pytest.raises(ValueError, match="Já existe uma tabela"):
        SpreadsheetExchange(store).import_xlsx(source)
    assert [table["name"] for table in store.list_tables()] == ["Conflito"]
    assert store.list_records(existing) == []


def test_xlsx_preview_lists_sheet_samples(tmp_path):
    from openpyxl import Workbook
    store, project = build_store(tmp_path)
    source = tmp_path / "preview.xlsx"
    workbook = Workbook()
    workbook.active.title = "Resumo"
    workbook.active.append(["A", "B"])
    workbook.active.append([1, 2])
    workbook.save(source)
    preview = SpreadsheetExchange(store).preview_xlsx(source, limit=1)
    assert preview["sheets"][0]["sheet_name"] == "Resumo"
    assert preview["sheets"][0]["rows"] == [["A", "B"], [1, 2]]

def test_oae_work_type_classification_is_persistent_and_does_not_change_source_values(tmp_path):
    store, project = build_store(tmp_path)
    table = store.create_table(project, "OAEs")
    store.add_column(table, "obra", "text")
    store.add_column(table, "Paf_kg_m2", "decimal")
    record = store.insert_record(table, {"obra": "OAE 01", "Paf_kg_m2": 80.5})

    assert store.set_record_work_type(record, "Viga biapoiada")
    assert store.list_record_work_types(table) == {record: "Viga biapoiada"}
    assert store.list_records(table)[0]["values"] == {
        "obra": "OAE 01",
        "Paf_kg_m2": 80.5,
    }

    reopened = WorkspaceStore(store.path)
    assert reopened.list_record_work_types(table) == {record: "Viga biapoiada"}
    assert reopened.set_record_work_type(record, "Laje")
    assert reopened.list_record_work_types(table) == {record: "Laje"}
    assert reopened.set_record_work_type(record, None)
    assert reopened.list_record_work_types(table) == {}


def test_oae_work_type_classification_rejects_unknown_type_and_cascades_on_delete(tmp_path):
    store, project = build_store(tmp_path)
    table = store.create_table(project, "OAEs")
    store.add_column(table, "obra", "text")
    record = store.insert_record(table, {"obra": "OAE 02"})

    with pytest.raises(ValueError, match="Tipo de obra"):
        store.set_record_work_type(record, "Ponte inventada")
    assert store.set_record_work_type(record, "Estaiada")
    assert store.delete_record(record)
    assert store.list_record_work_types(table) == {}


def test_workspace_schema_v2_migrates_additively_to_v3(tmp_path):
    import sqlite3
    path = tmp_path / "migration_v2.sqlite3"
    from app.documents.index import DocumentIndex
    DocumentIndex(path)
    store = WorkspaceStore(path)
    project = store.create_project("Legado v2")
    table = store.create_table(project, "Tabela")
    store.add_column(table, "Valor")
    record = store.insert_record(table, {"Valor": "preservado"})
    with sqlite3.connect(path) as db:
        db.execute("UPDATE ponte_schema_version SET version=2 WHERE component='workspace'")
        db.execute("DROP TABLE workspace_record_classifications")

    migrated = WorkspaceStore(path)
    assert migrated.list_records(table)[0]["values"] == {"Valor": "preservado"}
    assert migrated.list_record_work_types(table) == {}


def test_store_connection_is_closed_after_context(tmp_path):
    store = WorkspaceStore(tmp_path / "connection.sqlite3")

    with store._connect() as db:
        db.execute("SELECT 1")

    with pytest.raises(Exception, match="closed"):
        db.execute("SELECT 1")

def test_list_source_names_csv(tmp_path):
    source = tmp_path / "dados.csv"
    source.write_text("A,B\n1,2\n", encoding="utf-8")

    exchange = SpreadsheetExchange(None)

    assert exchange.list_source_names(source) == ["dados"]


def test_list_source_names_xlsx_returns_all_sheet_names(tmp_path):
    from openpyxl import Workbook

    source = tmp_path / "dados.xlsx"
    workbook = Workbook()
    workbook.active.title = "Resumo"
    workbook.create_sheet("Estruturas")
    workbook.save(source)
    workbook.close()

    exchange = SpreadsheetExchange(None)

    assert exchange.list_source_names(source) == ["Resumo", "Estruturas"]



def test_independent_catalog_schema_migrates_v3_and_preserves_data_ids(tmp_path):
    import sqlite3

    path = tmp_path / "legacy_v3.sqlite3"
    with sqlite3.connect(path) as db:
        db.executescript("""
            PRAGMA foreign_keys=ON;
            CREATE TABLE ponte_schema_version (
                component TEXT PRIMARY KEY, version INTEGER NOT NULL
            );
            INSERT INTO ponte_schema_version VALUES ('workspace', 3);
            CREATE TABLE workspace_projects (
                id INTEGER PRIMARY KEY, name TEXT NOT NULL,
                description TEXT NOT NULL DEFAULT '', metadata_json TEXT NOT NULL DEFAULT '{}',
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            );
            CREATE TABLE workspace_tables (
                id INTEGER PRIMARY KEY, project_id INTEGER NOT NULL REFERENCES workspace_projects(id) ON DELETE CASCADE,
                name TEXT NOT NULL, description TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                UNIQUE(project_id, name)
            );
            CREATE TABLE workspace_columns (
                id INTEGER PRIMARY KEY, table_id INTEGER NOT NULL REFERENCES workspace_tables(id) ON DELETE CASCADE,
                name TEXT NOT NULL, data_type TEXT NOT NULL, required INTEGER NOT NULL DEFAULT 0,
                default_json TEXT, formula TEXT, position INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(table_id, name)
            );
            CREATE TABLE workspace_records (
                id INTEGER PRIMARY KEY, table_id INTEGER NOT NULL REFERENCES workspace_tables(id) ON DELETE CASCADE,
                values_json TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            );
            CREATE TABLE workspace_record_classifications (
                record_id INTEGER PRIMARY KEY REFERENCES workspace_records(id) ON DELETE CASCADE,
                work_type TEXT NOT NULL, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            );
            CREATE TABLE workspace_relations (
                id INTEGER PRIMARY KEY, project_id INTEGER NOT NULL REFERENCES workspace_projects(id) ON DELETE CASCADE,
                source_table_id INTEGER NOT NULL REFERENCES workspace_tables(id) ON DELETE CASCADE,
                source_column_id INTEGER NOT NULL REFERENCES workspace_columns(id) ON DELETE CASCADE,
                target_table_id INTEGER NOT NULL REFERENCES workspace_tables(id) ON DELETE CASCADE,
                target_column_id INTEGER NOT NULL REFERENCES workspace_columns(id) ON DELETE CASCADE,
                relation_type TEXT NOT NULL DEFAULT 'many_to_one',
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                UNIQUE(source_column_id, target_column_id)
            );
            CREATE TABLE workspace_document_links (
                project_id INTEGER NOT NULL REFERENCES workspace_projects(id) ON DELETE CASCADE,
                document_id INTEGER NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
                linked_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                PRIMARY KEY(project_id, document_id)
            );
            INSERT INTO workspace_projects(id, name) VALUES (7, 'Base técnica');
            INSERT INTO workspace_tables(id, project_id, name)
                VALUES (11, 7, 'Base_limpa'), (12, 7, 'Tabela_aux');
            INSERT INTO workspace_columns(id, table_id, name, data_type, position)
                VALUES (13, 11, 'obra', 'integer', 0), (14, 12, 'obra_ref', 'integer', 0);
            INSERT INTO workspace_records(id, table_id, values_json)
                VALUES (17, 11, '{"obra": 42}');
            INSERT INTO workspace_record_classifications(record_id, work_type)
                VALUES (17, 'Viga biapoiada');
            INSERT INTO workspace_relations
                (id, project_id, source_table_id, source_column_id, target_table_id,
                 target_column_id, relation_type)
                VALUES (21, 7, 11, 13, 12, 14, 'one_to_many');
        """)

    migrated = WorkspaceStore(path)
    migrated_tables = migrated.list_tables()
    assert [(item["id"], item["name"]) for item in migrated_tables] == [
        (11, "Base_limpa"), (12, "Tabela_aux")
    ]
    relations = migrated.list_relations()
    assert len(relations) == 1
    assert relations[0]["id"] == 21
    assert relations[0]["relation_type"] == "one_to_many"
    assert "project_id" not in relations[0]
    assert migrated.list_columns(11)[0]["id"] == 13
    assert migrated.list_records(11)[0]["id"] == 17
    assert migrated.list_records(11)[0]["values"] == {"obra": 42}
    assert migrated.list_record_work_types(11) == {17: "Viga biapoiada"}
    with sqlite3.connect(path) as db:
        assert db.execute(
            "SELECT version FROM ponte_schema_version WHERE component='workspace'"
        ).fetchone()[0] == 4
        assert db.execute("PRAGMA foreign_key_check").fetchall() == []
        assert db.execute(
            "SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name='workspace_projects'"
        ).fetchone()[0] == 0


def test_v3_migration_refuses_duplicate_global_table_names_without_data_loss(tmp_path):
    import sqlite3

    path = tmp_path / "duplicate_names.sqlite3"
    with sqlite3.connect(path) as db:
        db.executescript("""
            CREATE TABLE ponte_schema_version (component TEXT PRIMARY KEY, version INTEGER NOT NULL);
            INSERT INTO ponte_schema_version VALUES ('workspace', 3);
            CREATE TABLE workspace_projects (id INTEGER PRIMARY KEY, name TEXT NOT NULL,
                description TEXT NOT NULL DEFAULT '', metadata_json TEXT NOT NULL DEFAULT '{}',
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
            CREATE TABLE workspace_tables (id INTEGER PRIMARY KEY, project_id INTEGER NOT NULL REFERENCES workspace_projects(id),
                name TEXT NOT NULL, description TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(project_id, name));
            CREATE TABLE workspace_columns (id INTEGER PRIMARY KEY, table_id INTEGER NOT NULL REFERENCES workspace_tables(id),
                name TEXT NOT NULL, data_type TEXT NOT NULL, required INTEGER NOT NULL DEFAULT 0,
                default_json TEXT, formula TEXT, position INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(table_id, name));
            CREATE TABLE workspace_records (id INTEGER PRIMARY KEY, table_id INTEGER NOT NULL REFERENCES workspace_tables(id),
                values_json TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
            CREATE TABLE workspace_record_classifications (record_id INTEGER PRIMARY KEY REFERENCES workspace_records(id),
                work_type TEXT NOT NULL, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
            CREATE TABLE workspace_relations (id INTEGER PRIMARY KEY, project_id INTEGER NOT NULL REFERENCES workspace_projects(id),
                source_table_id INTEGER NOT NULL REFERENCES workspace_tables(id), source_column_id INTEGER NOT NULL REFERENCES workspace_columns(id),
                target_table_id INTEGER NOT NULL REFERENCES workspace_tables(id), target_column_id INTEGER NOT NULL REFERENCES workspace_columns(id),
                relation_type TEXT NOT NULL DEFAULT 'many_to_one', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                UNIQUE(source_column_id, target_column_id));
            CREATE TABLE workspace_document_links (project_id INTEGER NOT NULL REFERENCES workspace_projects(id),
                document_id INTEGER NOT NULL, linked_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                PRIMARY KEY(project_id, document_id));
            INSERT INTO workspace_projects(id, name) VALUES (1, 'A'), (2, 'B');
            INSERT INTO workspace_tables(id, project_id, name) VALUES (1, 1, 'Dados'), (2, 2, 'dados');
        """)
    with pytest.raises(RuntimeError, match="nomes repetidos"):
        WorkspaceStore(path)
    with sqlite3.connect(path) as db:
        assert db.execute("SELECT COUNT(*) FROM workspace_tables").fetchone()[0] == 2
        assert db.execute(
            "SELECT version FROM ponte_schema_version WHERE component='workspace'"
        ).fetchone()[0] == 3

def test_preversioned_project_catalog_is_migrated_without_losing_tables(tmp_path):
    import sqlite3

    path = tmp_path / "preversioned.sqlite3"
    with sqlite3.connect(path) as db:
        db.executescript("""
            CREATE TABLE workspace_projects (
                id INTEGER PRIMARY KEY,
                name TEXT NOT NULL,
                description TEXT NOT NULL DEFAULT '',
                metadata_json TEXT NOT NULL DEFAULT '{}',
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            );
            CREATE TABLE workspace_tables (
                id INTEGER PRIMARY KEY,
                project_id INTEGER NOT NULL REFERENCES workspace_projects(id) ON DELETE CASCADE,
                name TEXT NOT NULL,
                description TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                UNIQUE(project_id, name)
            );
            INSERT INTO workspace_projects(id, name) VALUES (4, 'Base técnica');
            INSERT INTO workspace_tables(id, project_id, name)
                VALUES (9, 4, 'Tabela antiga');
        """)

    migrated = WorkspaceStore(path)

    assert [(item["id"], item["name"]) for item in migrated.list_tables()] == [
        (9, "Tabela antiga")
    ]
    with sqlite3.connect(path) as db:
        assert db.execute(
            "SELECT version FROM ponte_schema_version WHERE component='workspace'"
        ).fetchone()[0] == 4
        names = {
            row[0] for row in db.execute(
                "SELECT name FROM sqlite_master WHERE type='table'"
            )
        }
        assert "workspace_projects" not in names
        assert db.execute("PRAGMA foreign_key_check").fetchall() == []
