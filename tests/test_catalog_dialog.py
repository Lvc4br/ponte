from PySide6.QtCore import QTimer
from PySide6.QtWidgets import (
    QApplication, QDialogButtonBox, QFileDialog, QInputDialog, QLineEdit,
    QMessageBox, QPushButton,
)

from app.workspace.store import WorkspaceStore
from app.ui.workspace_dialog import WorkspaceDialog
from app.ui.ponte_shell import PonteMainWindow


def _application():
    return QApplication.instance() or QApplication([])


def test_catalog_mode_hides_project_and_document_management(tmp_path):
    _application()
    store = WorkspaceStore(tmp_path / "catalog.sqlite3")

    dialog = WorkspaceDialog(store, catalog_mode=True)

    assert store.list_projects()[0]["name"] == "Base técnica"
    assert dialog.add_project_button.isHidden()
    labels = {button.text() for button in dialog.findChildren(QPushButton)}
    assert "Vincular documento" not in labels
    assert "Documentos do projeto" not in labels
    assert {"Nova tabela", "Nova coluna", "Novo registro", "Relacionar colunas"} <= labels
    assert {"Criar backup", "Verificar backup", "Restaurar backup"} <= labels
    dialog.close()


def test_active_shell_exposes_catalog_without_project_or_document_modules(monkeypatch, tmp_path):
    _application()
    store_path = tmp_path / "shell.sqlite3"
    monkeypatch.setattr(
        "app.ui.ponte_shell.WorkspaceStore",
        lambda: WorkspaceStore(store_path),
    )

    window = PonteMainWindow()

    assert "Base t?cnica" not in window.pages
    assert "Tabelas de engenharia" in window.pages
    assert window.pages["Tabelas de engenharia"] is not None
    assert window.stack.indexOf(window.pages["Tabelas de engenharia"]) >= 0
    assert "Importar dados" in window.pages
    assert "An\u00e1lise de engenharia" in window.pages
    assert "Relat\u00f3rios" in window.pages
    assert "Projetos e obras" not in window.pages
    assert "Documentos" not in window.pages
    # CIO opens on the technical catalog; import remains available by navigation.
    assert window.stack.currentWidget() is window.pages["Tabelas de engenharia"]
    window.navigate("Tabelas de engenharia")
    assert window.stack.currentWidget() is window.pages["Tabelas de engenharia"]
    window.navigate("Importar dados")
    assert window.stack.currentWidget() is window.pages["Importar dados"]
    window.close()


def test_catalog_dialog_imports_edits_exports_and_verifies_backup(monkeypatch, tmp_path):
    _application()
    store = WorkspaceStore(tmp_path / "catalog.sqlite3")
    dialog = WorkspaceDialog(store, catalog_mode=True)
    source = tmp_path / "materials.csv"
    source.write_text("material;cost_per_unit\nconcrete;425.50\n", encoding="utf-8")
    exported = tmp_path / "export.csv"
    backup = tmp_path / "catalog-backup.sqlite3"

    monkeypatch.setattr(QFileDialog, "getOpenFileName", lambda *args: (str(source), "CSV"))
    monkeypatch.setattr(QFileDialog, "getSaveFileName", lambda *args: (str(exported), "CSV"))
    monkeypatch.setattr(QMessageBox, "question", lambda *args: QMessageBox.StandardButton.Yes)
    monkeypatch.setattr(QMessageBox, "information", lambda *args: QMessageBox.StandardButton.Ok)
    monkeypatch.setattr(QMessageBox, "warning", lambda *args: QMessageBox.StandardButton.Yes)

    dialog._import_csv()
    table_id = dialog.table_id
    table = store.list_tables(dialog.project_id)[0]
    records = store.list_records(table_id)
    assert table["name"] == "materials"
    assert records[0]["values"] == {"material": "concrete", "cost_per_unit": "425.50"}

    record_id = records[0]["id"]
    dialog.grid.item(0, 1).setText("steel")
    dialog._cell_changed(0, 1)
    assert store.list_records(table_id)[0]["values"]["material"] == "steel"

    monkeypatch.setattr(QFileDialog, "getSaveFileName", lambda *args: (str(exported), "CSV"))
    dialog._export_csv()
    assert "steel" in exported.read_text(encoding="utf-8")

    monkeypatch.setattr(QFileDialog, "getSaveFileName", lambda *args: (str(backup), "SQLite"))
    dialog._create_backup()
    assert backup.is_file()
    assert dialog.store.list_records(table_id)[0]["id"] == record_id

    monkeypatch.setattr(QFileDialog, "getOpenFileName", lambda *args: (str(backup), "SQLite"))
    dialog._verify_backup()
    assert dialog.store.list_records(table_id)[0]["values"]["material"] == "steel"
    assert dialog.store.path == store.path
    dialog.close()


def test_catalog_dialog_creates_persisted_record_from_form(tmp_path):
    app = _application()
    store = WorkspaceStore(tmp_path / "records.sqlite3")
    dialog = WorkspaceDialog(store, catalog_mode=True)
    table_id = store.create_table(dialog.project_id, "materials")
    store.add_column(table_id, "unit_cost", "decimal", required=True)
    dialog._project_changed(dialog.projects.currentIndex())
    dialog.tables.setCurrentIndex(dialog.tables.findData(table_id))

    def fill_and_submit():
        modal = app.activeModalWidget()
        assert modal is not None
        modal.findChild(QLineEdit).setText("425.5")
        modal.findChild(QDialogButtonBox).button(
            QDialogButtonBox.StandardButton.Save
        ).click()

    QTimer.singleShot(0, fill_and_submit)
    dialog._add_record()

    record = store.list_records(table_id)[0]
    assert record["values"] == {"unit_cost": 425.5}
    assert dialog.grid.rowCount() == 1
    dialog.close()


def test_catalog_dialog_creates_typed_relation_from_ui_flow(monkeypatch, tmp_path):
    _application()
    store = WorkspaceStore(tmp_path / "relations.sqlite3")
    dialog = WorkspaceDialog(store, catalog_mode=True)
    project_id = dialog.project_id
    materials_id = store.create_table(project_id, "materials")
    store.add_column(materials_id, "material_id", "text")
    prices_id = store.create_table(project_id, "prices")
    source_column_id = store.add_column(prices_id, "material_id", "text")
    target_column_id = store.add_column(materials_id, "id", "text")
    dialog._project_changed(dialog.projects.currentIndex())
    dialog.tables.setCurrentIndex(dialog.tables.findData(prices_id))

    selections = iter([
        "material_id · text",
        f"materials · ID {materials_id}",
        "id · text",
        "many_to_one",
    ])
    monkeypatch.setattr(QInputDialog, "getItem", lambda *args: (next(selections), True))

    dialog._manage_relations()

    relation = store.list_relations(project_id)[0]
    assert relation["source_column_id"] == source_column_id
    assert relation["target_column_id"] == target_column_id
    assert relation["relation_type"] == "many_to_one"
    dialog.close()
