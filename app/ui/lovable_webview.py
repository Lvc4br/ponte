"""Qt WebEngine host for the original CIO React interface.

The approved React/CSS frontend runs locally. This bridge keeps all engineering
records inside the existing SQLite WorkspaceStore; no cloud service is used.
"""
from __future__ import annotations

import json
import os
from pathlib import Path
import sys
from datetime import datetime

from PySide6.QtCore import QObject, Slot, QUrl, QStandardPaths, QMarginsF
from PySide6.QtGui import QPageLayout, QPageSize
from PySide6.QtWidgets import QMainWindow, QMessageBox, QFileDialog
from PySide6.QtWebChannel import QWebChannel
from PySide6.QtWebEngineWidgets import QWebEngineView

from app.data.sql_loader import APP_DIR
from app.workspace.store import WorkspaceStore
from app.version import APP_VERSION


class CioLocalBridge(QObject):
    def __init__(self, store: WorkspaceStore | None = None):
        super().__init__()
        if store is not None:
            self.store = store
        else:
            configured_db = os.environ.get("CIO_DB_PATH")
            self.store = WorkspaceStore(configured_db) if configured_db else WorkspaceStore()

    @Slot(result=str)
    def loadWorkspace(self) -> str:
        try:
            result = []
            for project in self.store.list_projects():
                for table in self.store.list_tables(project["id"]):
                    columns = self.store.list_columns(table["id"])
                    work_types = self.store.list_record_work_types(table["id"])
                    rows = []
                    for record in self.store.list_records(table["id"]):
                        row = dict(record["values"])
                        row["__record_id"] = str(record["id"])
                        classification = work_types.get(int(record["id"]))
                        if classification and not row.get("tipo_obra"):
                            row["tipo_obra"] = classification
                        rows.append(row)
                    updated_raw = str(table.get("updated_at") or "")
                    try:
                        updated = datetime.fromisoformat(updated_raw.replace("Z", "")).strftime("%d/%m/%Y")
                    except ValueError:
                        updated = updated_raw[:10]
                    result.append({
                        "id": str(table["id"]),
                        "name": table["name"],
                        "collection": project["name"],
                        "description": table.get("description", ""),
                        "rows": rows,
                        "updated": updated[:10],
                        "source": "LOCAL",
                        "status": "Validada",
                        "columns": [c["name"] for c in columns],
                    })
            return json.dumps({"ok": True, "tables": result}, ensure_ascii=False, default=str)
        except Exception as exc:
            return json.dumps({"ok": False, "error": str(exc)}, ensure_ascii=False)

    @Slot(str, result=str)
    def saveWorkspace(self, payload: str) -> str:
        try:
            tables = json.loads(payload)
            if not isinstance(tables, list):
                raise ValueError("Formato inválido para a base de tabelas.")
            projects = {p["name"]: p["id"] for p in self.store.list_projects()}
            existing_tables = {}
            for project in self.store.list_projects():
                for table in self.store.list_tables(project["id"]):
                    existing_tables[str(table["id"])] = (project, table)
            retained = set()
            id_map = {}
            record_ids = {}

            for item in tables:
                name = str(item.get("name") or "").strip()
                collection = str(item.get("collection") or "Sem coleção").strip()
                if not name:
                    continue
                project_id = projects.get(collection)
                if project_id is None:
                    project_id = self.store.create_project(collection)
                    projects[collection] = project_id

                raw_id = str(item.get("id", ""))
                current = existing_tables.get(raw_id)
                if current:
                    project, table = current
                    table_id = int(table["id"])
                    retained.add(raw_id)
                    description = str(item.get("description", ""))
                    if table["name"] != name or str(table.get("description") or "") != description:
                        self.store.update_table(table_id, name=name, description=description)
                    if int(project["id"]) != int(project_id):
                        with self.store._connect() as db:
                            db.execute("UPDATE workspace_tables SET project_id=? WHERE id=?", (int(project_id), table_id))
                else:
                    table_id = self.store.create_table(
                        project_id, name, str(item.get("description", ""))
                    )
                id_map[raw_id] = str(table_id)

                schema = self.store.list_columns(table_id)
                schema_names = {column["name"] for column in schema}
                formula_names = {column["name"] for column in schema if column.get("formula")}
                rows = [row for row in (item.get("rows") or []) if isinstance(row, dict)]
                fields = {
                    str(key) for row in rows for key in row
                    if key not in {"__record_id", "__work_type", "__record_updated"}
                    and key not in formula_names
                }
                for field in sorted(fields - schema_names):
                    samples = [row.get(field) for row in rows if row.get(field) not in (None, "")]
                    if samples and all(isinstance(value, bool) for value in samples):
                        data_type = "boolean"
                    elif samples and all(isinstance(value, int) and not isinstance(value, bool) for value in samples):
                        data_type = "integer"
                    elif samples and all(isinstance(value, (int, float)) and not isinstance(value, bool) for value in samples):
                        data_type = "decimal"
                    elif samples and all(isinstance(value, (dict, list)) for value in samples):
                        data_type = "json"
                    elif samples and all(isinstance(value, str) for value in samples):
                        data_type = "text"
                    else:
                        data_type = "json"
                    self.store.add_column(table_id, field, data_type)
                    schema_names.add(field)
                existing_records = {
                    str(record["id"]): record["values"]
                    for record in self.store.list_records(table_id)
                }
                saved_record_ids = []
                for row in rows:
                    values = {
                        str(key): value for key, value in row.items()
                        if key not in {"__record_id", "__work_type", "__record_updated"}
                        and key not in formula_names
                    }
                    record_id = row.get("__record_id")
                    if record_id is not None and str(record_id) in existing_records:
                        previous_values = existing_records[str(record_id)]
                        changed = any(previous_values.get(key) != value for key, value in values.items())
                        if changed:
                            self.store.update_record(int(record_id), values)
                    else:
                        record_id = self.store.insert_record(table_id, values)
                        existing_records[str(record_id)] = values
                    saved_record_ids.append(str(record_id))
                    work_type = row.get("__work_type") or row.get("tipo_obra")
                    if work_type in self.store.WORK_TYPES:
                        self.store.set_record_work_type(int(record_id), work_type)
                record_ids[raw_id] = saved_record_ids

            for table_id, (_project, _table) in existing_tables.items():
                if table_id not in retained:
                    self.store.delete_table(int(table_id))
            return json.dumps({"ok": True, "id_map": id_map, "record_ids": record_ids})
        except Exception as exc:
            return json.dumps({"ok": False, "error": str(exc)}, ensure_ascii=False)

    @Slot(result=str)
    def loadPreferences(self) -> str:
        from PySide6.QtCore import QSettings
        settings = QSettings("EGT", "CIO")
        return json.dumps({
            "theme": settings.value("cio/theme", "light"),
            "density": settings.value("cio/density", "comfortable"),
            "sidebar": settings.value("cio/sidebar", "expanded"),
            "contrast": settings.value("cio/contrast", False, type=bool),
        })

    @Slot(str, result=str)
    def savePreferences(self, payload: str) -> str:
        try:
            from PySide6.QtCore import QSettings
            values = json.loads(payload)
            settings = QSettings("EGT", "CIO")
            for key in ("theme", "density", "sidebar", "contrast"):
                if key in values:
                    settings.setValue("cio/" + key, values[key])
            return json.dumps({"ok": True})
        except Exception as exc:
            return json.dumps({"ok": False, "error": str(exc)})


class CIO40WebWindow(QMainWindow):
    def __init__(self, store: WorkspaceStore | None = None):
        super().__init__()
        self.setWindowTitle(f"CIO — Estação local de dados técnicos · v{APP_VERSION}")
        self.resize(1440, 900)
        self.setMinimumSize(1024, 680)

        frontend_root = Path(getattr(sys, "_MEIPASS", APP_DIR))
        frontend = frontend_root / "desktop_ui" / "app" / "dist" / "index.html"
        if not frontend.is_file():
            QMessageBox.critical(
                self, "Interface do CIO não encontrada",
                "A interface aprovada ainda não foi compilada.\n\n"
                "Execute o build da interface em desktop_ui/app antes de abrir o CIO."
            )
            raise FileNotFoundError(frontend)

        self.view = QWebEngineView(self)
        self.channel = QWebChannel(self.view.page())
        self.bridge = CioLocalBridge(store)
        self.channel.registerObject("cioBridge", self.bridge)
        self.view.page().setWebChannel(self.channel)
        self.view.page().profile().downloadRequested.connect(self._handle_download)
        self.view.page().printRequested.connect(lambda *_: self._handle_print_request())
        self.view.page().pdfPrintingFinished.connect(self._on_pdf_printed)
        self.setCentralWidget(self.view)
        self.view.load(QUrl.fromLocalFile(str(frontend.resolve())))

    def _handle_download(self, download):
        suggested = download.downloadFileName() or "exportacao_CIO"
        downloads = QStandardPaths.writableLocation(QStandardPaths.StandardLocation.DownloadLocation) or str(Path.home())
        destination, _ = QFileDialog.getSaveFileName(
            self, "Salvar arquivo do CIO", str(Path(downloads) / suggested),
            "Todos os arquivos (*.*)"
        )
        if not destination:
            download.cancel()
            return
        target = Path(destination)
        download.setDownloadDirectory(str(target.parent))
        download.setDownloadFileName(target.name)
        download.accept()

    def _handle_print_request(self):
        downloads = QStandardPaths.writableLocation(QStandardPaths.DownloadLocation) or str(Path.home())
        destination, _ = QFileDialog.getSaveFileName(
            self, "Salvar relatório do CIO em PDF",
            str(Path(downloads) / "relatorio_CIO.pdf"),
            "Documento PDF (*.pdf)"
        )
        if not destination:
            return
        if not destination.lower().endswith(".pdf"):
            destination += ".pdf"
        layout = QPageLayout(
            QPageSize(QPageSize.PageSizeId.A4),
            QPageLayout.Orientation.Landscape,
            QMarginsF(12, 12, 12, 12),
        )
        self.view.page().printToPdf(destination, layout)

    def _on_pdf_printed(self, file_path, success):
        if success:
            QMessageBox.information(self, "Relatório exportado", f"PDF salvo em:\n{file_path}")
        else:
            QMessageBox.warning(self, "Falha na exportação", "O CIO não conseguiu gerar o arquivo PDF.")
