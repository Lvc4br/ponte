from PySide6.QtWidgets import QApplication, QDialog, QDialogButtonBox

from app.ui.cio_v040 import CIO40MainWindow
from app.version import APP_VERSION
from app.workspace.store import WorkspaceStore


def _app():
    return QApplication.instance() or QApplication([])


def _store_with_data(path):
    store = WorkspaceStore(path)
    project_id = store.create_project("Coleção de concreto")
    table_id = store.create_table(project_id, "Quantitativos")
    store.add_column(table_id, "tipo_obra", "text")
    store.add_column(table_id, "volume_m3", "decimal")
    store.add_column(table_id, "area_m2", "decimal")
    store.insert_record(table_id, {
        "tipo_obra": "Edificação", "volume_m3": 12.5, "area_m2": 80.0
    })
    store.insert_record(table_id, {
        "tipo_obra": "Ponte", "volume_m3": 25.0, "area_m2": 120.0
    })
    return store, project_id, table_id


def test_v040_shell_exposes_all_primary_modules_and_preferences(tmp_path):
    _app()
    store, _, _ = _store_with_data(tmp_path / "v040-shell.sqlite3")
    window = CIO40MainWindow(store=store)

    assert window.stack.currentWidget() is window.pages["Tabelas de engenharia"]
    assert set(window.v040_nav_buttons) == {
        "Tabelas de engenharia", "Importar dados", "Análise de engenharia",
        "Relatórios", "Preferências",
    }
    assert window.v040_nav_buttons["Tabelas de engenharia"].isChecked()
    assert window.pages["Preferências"] in [
        window.stack.widget(index) for index in range(window.stack.count())
    ]
    assert window.minimumWidth() == 1024
    window.close()


def test_v040_analysis_keeps_metrics_visible_with_advanced_filters(tmp_path):
    _app()
    store, project_id, table_id = _store_with_data(tmp_path / "v040-analysis.sqlite3")
    window = CIO40MainWindow(store=store)

    assert window.analysis_project.currentData() == project_id
    assert window.analysis_dataset.currentData() == table_id
    assert window.analysis_table.rowCount() == 2
    assert window.analysis_kpi_labels["records"].text() == "2"
    assert window.analysis_kpi_labels["volume"].text() == "37,50"
    assert window.analysis_kpi_labels["area"].text() == "100,00"

    window.analysis_filters_toggle.click()
    _app().processEvents()
    assert not window.analysis_filters_panel.isHidden()
    assert not window.analysis_summary_panel.isHidden()
    assert not window.analysis_kpi_panel.isHidden()

    field, minimum, maximum = window.analysis_filter_rows[0]
    field.setCurrentIndex(field.findData("volume_m3"))
    minimum.setText("20")
    maximum.setText("30")
    window._apply_analysis_filters()

    assert window.analysis_table.rowCount() == 1
    assert window.analysis_kpi_labels["records"].text() == "1"
    assert window.analysis_kpi_labels["volume"].text() == "25,00"
    assert window.analysis_kpi_labels["area"].text() == "120,00"
    window.close()


def test_v040_clear_preserves_selected_collection_and_table(tmp_path):
    _app()
    store, project_id, table_id = _store_with_data(tmp_path / "v040-clear.sqlite3")
    window = CIO40MainWindow(store=store)
    field, minimum, maximum = window.analysis_filter_rows[0]
    field.setCurrentIndex(field.findData("volume_m3"))
    minimum.setText("20")
    if window.analysis_work_type_filter.count() > 1:
        window.analysis_work_type_filter.setCurrentIndex(1)
    window._apply_analysis_filters()
    assert window.analysis_table.rowCount() <= 1

    window._clear_analysis_filters()

    assert window.analysis_project.currentData() == project_id
    assert window.analysis_dataset.currentData() == table_id
    assert window.analysis_work_type_filter.currentIndex() == 0
    assert window.analysis_table.rowCount() == 2
    window.close()

def test_v040_catalog_and_reports_use_real_workspace_records(tmp_path):
    _app()
    store, project_id, table_id = _store_with_data(tmp_path / "v040-modules.sqlite3")
    window = CIO40MainWindow(store=store)

    catalog = window.pages["Tabelas de engenharia"]
    assert catalog.v040_metrics["tables"].text() == "1"
    assert catalog.v040_metrics["collections"].text() == "1"
    assert catalog.v040_metrics["records"].text() == "2"
    assert catalog.catalog_collection_filter.findData(project_id) >= 0
    assert catalog.catalog_table.rowCount() == 1
    assert catalog.catalog_table.item(0, 0).text() == "Quantitativos"
    assert catalog.catalog_table.item(0, 2).text() == "2"

    window.navigate("Relatórios")
    assert window.report_preview_table.rowCount() == 2
    assert window.report_preview_table.columnCount() == 4
    assert "2 registro(s)" in window.report_preview_label.text()
    assert window.report_scope_label.text().find("Quantitativos") >= 0
    window.close()

def test_v040_analysis_layout_fits_required_desktop_resolutions(tmp_path):
    app = _app()
    store, _, _ = _store_with_data(tmp_path / "v040-layout.sqlite3")
    window = CIO40MainWindow(store=store)
    window.show()
    app.processEvents()
    window.analysis_filters_toggle.click()
    app.processEvents()

    for width, height in ((1024, 768), (1280, 960)):
        window.resize(width, height)
        app.processEvents()
        assert window.analysis_table.height() >= 80
        assert not window.analysis_summary_panel.isHidden()
        assert not window.analysis_kpi_panel.isHidden()
        assert window.analysis_table.verticalScrollBarPolicy().name == "ScrollBarAsNeeded"

    window.close()

def test_v040_preferences_control_sidebar_density_and_contrast(tmp_path):
    _app()
    store, _, _ = _store_with_data(tmp_path / "v040-preferences.sqlite3")
    window = CIO40MainWindow(store=store)

    window.v040_density_combo.setCurrentIndex(
        window.v040_density_combo.findData("compact")
    )
    assert window._v040_density == "compact"

    window.v040_contrast_check.setChecked(True)
    assert window._v040_high_contrast is True

    window.v040_sidebar_combo.setCurrentIndex(
        window.v040_sidebar_combo.findData("hidden")
    )
    assert window.v040_sidebar.maximumWidth() == 0

    window.v040_sidebar_combo.setCurrentIndex(
        window.v040_sidebar_combo.findData("expanded")
    )
    assert window.v040_sidebar.maximumWidth() == 226
    window.v040_density_combo.setCurrentIndex(
        window.v040_density_combo.findData("comfortable")
    )
    window.v040_contrast_check.setChecked(False)
    window.close()

def test_v040_real_import_opens_analysis_with_imported_table(monkeypatch, tmp_path):
    _app()
    store = WorkspaceStore(tmp_path / "v040-import.sqlite3")
    window = CIO40MainWindow(store=store)
    source = tmp_path / "concreto.csv"
    source.write_text(
        "Elemento,Consumo\nViga,18.5\nPilar,22.0\n",
        encoding="utf-8",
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
    assert tables[0]["name"] == "concreto"
    assert window.stack.currentWidget() is window.pages["Análise de engenharia"]
    assert window.analysis_dataset.currentData() == tables[0]["id"]
    assert window.analysis_table.rowCount() == 2
    window.close()

def test_cio_application_version_is_040():
    assert APP_VERSION == "0.4.0"
