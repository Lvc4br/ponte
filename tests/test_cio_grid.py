from PySide6.QtCore import Qt
from PySide6.QtTest import QTest
from PySide6.QtWidgets import QApplication, QComboBox, QTableWidgetItem, QPushButton, QScrollArea, QLabel

from app.ui.catalog_grid import TechnicalCatalogPage
from app.ui.ponte_shell import PonteMainWindow
from app.workspace.store import WorkspaceStore


def _application():
    return QApplication.instance() or QApplication([])


def _page(tmp_path):
    app = _application()
    store = WorkspaceStore(tmp_path / "cio.sqlite3")
    project = store.create_project("Base técnica")
    table = store.create_table(project, "Índices")
    store.add_column(table, "Tipo", "text", required=True)
    store.add_column(table, "Consumo", "decimal")
    return app, store, table, TechnicalCatalogPage(store)


def test_inline_grid_saves_new_and_edited_rows(tmp_path):
    _, store, table, page = _page(tmp_path)
    assert page.grid.columnCount() == 3
    page.add_row()
    row = page.grid.rowCount() - 1
    page.grid.item(row, 1).setText("Laje")
    assert store.list_records(table)[0]["values"]["Tipo"] == "Laje"
    page.grid.item(row, 2).setText("18,5")
    record = store.list_records(table)[0]
    assert record["values"] == {"Tipo": "Laje", "Consumo": 18.5}
    assert "salva" in page.status.text().casefold()
    page.close()


def test_grid_pastes_tsv_interval_into_records(tmp_path):
    _, store, table, page = _page(tmp_path)
    QApplication.clipboard().setText("Viga\t21.5\nPilar\t35")
    page.grid.insertRow(0)
    page.grid.setItem(0, 0, QTableWidgetItem(""))
    page.grid.setItem(0, 1, QTableWidgetItem(""))
    page.grid.setItem(0, 2, QTableWidgetItem(""))
    page.grid.setCurrentCell(0, 1)
    QTest.keyClick(page.grid, Qt.Key.Key_V, Qt.KeyboardModifier.ControlModifier)
    records = store.list_records(table)
    assert [record["values"]["Tipo"] for record in records] == ["Viga", "Pilar"]
    assert [record["values"]["Consumo"] for record in records] == [21.5, 35.0]
    page.close()


def test_search_filters_grid_without_leaving_table(tmp_path):
    _, store, table, page = _page(tmp_path)
    store.insert_record(table, {"Tipo": "Viga", "Consumo": 12.0})
    store.insert_record(table, {"Tipo": "Pilar", "Consumo": 18.0})
    page.refresh_grid()
    page.search.setText("pil")
    assert page.grid.isRowHidden(0)
    assert not page.grid.isRowHidden(1)
    page.close()


def test_table_sidebar_lists_legacy_tables_without_project_controls(tmp_path):
    _, store, table, page = _page(tmp_path)
    assert page.table_id == table
    assert page.table_list.currentItem().text() == "Índices"
    assert page.table_title.text() == "Índices"
    assert not page.findChildren(QComboBox)
    page.close()



def test_catalog_data_appears_in_analysis_import_manager_and_reports(tmp_path):
    _application()
    store = WorkspaceStore(tmp_path / "integration.sqlite3")
    window = PonteMainWindow(store=store)
    # The shell starts with no collections. Create data afterward, as in the reported UI flow.
    legacy_project_id = store.create_project("Legacy collection")
    project_id = store.create_project("CIO integration collection")
    assert legacy_project_id != project_id
    table_id = store.create_table(project_id, "cio_integration_test")
    store.add_column(table_id, "work_type", "text")
    store.add_column(table_id, "span_m", "decimal")
    store.add_column(table_id, "area_m2", "decimal")
    store.add_column(table_id, "steel_kg_m2", "decimal")
    store.add_column(table_id, "aço_total_indicativo_kg_m²", "decimal")
    store.add_column(table_id, "aço_total_indicativo_kg_m³", "decimal")
    store.add_column(table_id, "Paf_kg_m2", "decimal")
    for row in (
        {"work_type": "industrial", "span_m": 15, "area_m2": 800, "steel_kg_m2": 18, "Paf_kg_m2": 10, "aço_total_indicativo_kg_m²": 18, "aço_total_indicativo_kg_m³": 0.25},
        {"work_type": "industrial", "span_m": 20, "area_m2": 1200, "steel_kg_m2": 22, "Paf_kg_m2": 20, "aço_total_indicativo_kg_m²": 22, "aço_total_indicativo_kg_m³": 0.30},
        {"work_type": "commercial", "span_m": 10, "area_m2": 500, "steel_kg_m2": 35, "Paf_kg_m2": 30, "aço_total_indicativo_kg_m²": 35, "aço_total_indicativo_kg_m³": 0.40},
    ):
        store.insert_record(table_id, row)

    analysis_page = next(name for name in window.pages if name.startswith("An"))
    window.navigate(analysis_page)
    assert window.analysis_project.currentData() == project_id
    assert window.analysis_dataset.currentData() == table_id
    assert window.analysis_table.rowCount() == 3
    cards = {card[1]: card[0].text() for card in window.analysis_indicator_cards}

    assert len(cards) == 6
    assert cards["Paf_kg_m2"] == "20,00"
    assert all(
        cards[field] == "Sem dados"
        for field in ("Pap_kg_m2", "em_m3_m2", "Af_m2_m2")
    )
    assert next(
        count.text() for _, field, _, count in window.analysis_indicator_cards
        if field == "Paf_kg_m2"
    ) == "Média descritiva · n=3"

    field, minimum, maximum = window.analysis_filter_rows[0]
    field.setCurrentIndex(field.findData("span_m"))
    minimum.setText("15")
    maximum.setText("18")
    window._apply_analysis_filters()

    assert window.analysis_table.rowCount() == 1

    filtered_cards = {
        card[1]: card[0].text()
        for card in window.analysis_indicator_cards
    }
    assert len(filtered_cards) == 6
    assert filtered_cards["Paf_kg_m2"] == "10,00"
    assert next(
        count.text() for _, field, _, count in window.analysis_indicator_cards
        if field == "Paf_kg_m2"
    ) == "Média descritiva · n=1"

    window._clear_analysis_filters()

    window.navigate("Importar dados")
    assert window.manager_project_combo.findData(project_id) >= 0
    window._toggle_table_manager(True)
    assert window.manager_tables_grid.rowCount() == 1
    assert window.manager_tables_grid.item(0, 0).text() == "cio_integration_test"

    report_page = next(name for name in window.pages if name.startswith("Rel"))
    window.navigate(report_page)
    assert window.report_category_field.findData("area_m2") >= 0
    assert window.report_value_field.findData("steel_kg_m2") >= 0
    reopened = WorkspaceStore(store.path)
    assert len(reopened.list_records(table_id)) == 3
    window.close()


def test_required_window_resolutions_keep_analysis_inside_view(tmp_path):
    app = _application()
    window = PonteMainWindow(store=WorkspaceStore(tmp_path / "layout.sqlite3"))
    window.show()
    app.processEvents()

    analysis_name = next(
        name for name in window.pages if name.startswith("An")
    )

    assert window.minimumWidth() == 1024
    for width, height in ((1024, 768), (1280, 960), (1366, 768), (1600, 900), (1920, 1080)):
        window.resize(width, height)
        window.navigate(analysis_name)
        app.processEvents()

        scroll = window.pages[analysis_name].findChild(QScrollArea)
        assert scroll is None
        assert window.analysis_table.horizontalScrollBarPolicy().name == "ScrollBarAsNeeded"
        assert window.analysis_table.verticalScrollBarPolicy().name == "ScrollBarAsNeeded"

        # Advanced filters are collapsed initially; the table gets the full workspace width.
        assert window.analysis_filters_panel.parentWidget() is window.analysis_workspace
        assert window.analysis_results_panel.parentWidget() is window.analysis_workspace
        workspace_layout = window.analysis_workspace.layout()
        assert workspace_layout.indexOf(window.analysis_filters_panel) == 0
        assert workspace_layout.indexOf(window.analysis_results_panel) == 1
        assert window.analysis_filters_panel.isHidden()
        assert not window.analysis_filters_toggle.isChecked()
        assert window.analysis_filters_panel.height() == 292
        filter_grid = window.analysis_filters_panel.body.itemAt(2).layout()
        assert all(filter_grid.rowMinimumHeight(row) >= 30 for row in range(4))
        window.analysis_filters_toggle.click()
        app.processEvents()
        assert not window.analysis_filters_panel.isHidden()
        assert not window.analysis_summary_panel.isHidden()
        assert window.analysis_generate_report_button.text() == "Gerar relatório"
        assert window.analysis_export_data_button.text() == "Exportar dados"
        assert (
            window.analysis_filters_panel.geometry().bottom()
            < window.analysis_results_panel.geometry().top()
        )
        assert window.analysis_search.geometry().bottom() < window.analysis_filters_panel.height()
        window.analysis_filters_toggle.click()
        app.processEvents()
        assert window.analysis_filters_panel.isHidden()
        assert not window.analysis_summary_panel.isHidden()
        page_layout = window.pages[analysis_name].layout()
        assert page_layout.indexOf(window.analysis_workspace) < page_layout.indexOf(
            window.analysis_total_label.parentWidget()
        )

    window.close()

def test_shell_imports_csv_without_preview(monkeypatch, tmp_path):
    _application()
    store = WorkspaceStore(tmp_path / "direct-import.sqlite3")
    window = PonteMainWindow(store=store)

    source = tmp_path / "materiais.csv"
    source.write_text(
        "Material,Consumo\nConcreto,25.5\nAco,80\n",
        encoding="utf-8",
    )

    def reject_preview(*args, **kwargs):
        raise AssertionError("The import flow must not call preview_csv.")

    monkeypatch.setattr(
        "app.ui.ponte_shell.SpreadsheetExchange.preview_csv",
        reject_preview,
    )
    monkeypatch.setattr(
        "app.ui.ponte_shell.QMessageBox.information",
        lambda *args: None,
    )

    window.select_import_file(str(source))

    projects = store.list_projects()
    assert len(projects) == 1

    tables = store.list_tables(projects[0]["id"])
    assert len(tables) == 1
    assert tables[0]["name"] == "materiais"

    # The catalog page must be rebuilt after an import performed after startup.
    catalog = window.pages["Tabelas de engenharia"]
    assert catalog.table_list.count() == 1
    assert catalog.table_list.currentItem().text() == "materiais"
    assert any(
        label.text() == "LOGOTIPO OFICIAL NÃO CONFIGURADO"
        for label in window.findChildren(QLabel)
    )

    records = store.list_records(tables[0]["id"])
    assert [record["values"]["Material"] for record in records] == [
        "Concreto",
        "Aco",
    ]

    window.close()

def test_shell_replaces_existing_table_after_successful_import(monkeypatch, tmp_path):
    _application()
    store = WorkspaceStore(tmp_path / "replace-import.sqlite3")
    project_id = store.create_project("Base t?cnica")

    old_id = store.create_table(project_id, "materiais")
    store.add_column(old_id, "Antigo")
    store.insert_record(old_id, {"Antigo": "registro antigo"})

    source = tmp_path / "materiais.csv"
    source.write_text(
        "Material,Consumo\nConcreto,25.5\n",
        encoding="utf-8",
    )

    monkeypatch.setattr(
        "app.ui.ponte_shell.QMessageBox.exec",
        lambda self: None,
    )
    monkeypatch.setattr(
        "app.ui.ponte_shell.QMessageBox.clickedButton",
        lambda self: next(
            button for button in self.buttons()
            if button.text() == "Substituir existentes"
        ),
    )
    monkeypatch.setattr(
        "app.ui.ponte_shell.QMessageBox.information",
        lambda *args: None,
    )

    window = PonteMainWindow(store=store)
    window.select_import_file(str(source))

    tables = store.list_tables(project_id)
    assert len(tables) == 1
    assert tables[0]["name"] == "materiais"
    assert tables[0]["id"] != old_id

    columns = store.list_columns(tables[0]["id"])
    assert [column["name"] for column in columns] == ["Material", "Consumo"]

    records = store.list_records(tables[0]["id"])
    assert records[0]["values"] == {
        "Material": "Concreto",
        "Consumo": "25.5",
    }

    window.close()
