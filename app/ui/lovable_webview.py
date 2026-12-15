from __future__ import annotations

import ctypes
import json
import os
import sys
import threading
from datetime import datetime
from pathlib import Path
from typing import Any


from app.data.sql_loader import APP_DIR
from app.version import APP_VERSION
from app.workspace.store import WorkspaceStore


DEFAULT_PREFERENCES = {
    "theme": "light",
    "density": "comfortable",
    "sidebar": "expanded",
    "contrast": False,
}


class CioLocalBridge:
    """Python API exposed to the local React UI through pywebview."""

    def __init__(self, store: WorkspaceStore | None = None) -> None:
        if store is not None:
            self.store = store
        else:
            configured_db = os.environ.get("CIO_DB_PATH")
            self.store = WorkspaceStore(configured_db) if configured_db else WorkspaceStore()

        local_app_data = os.environ.get("LOCALAPPDATA")
        user_root = Path(local_app_data) if local_app_data else Path.home() / ".local"
        self.user_data_dir = user_root / "EGT" / "CIO"
        self.user_data_dir.mkdir(parents=True, exist_ok=True)
        self.preferences_file = self.user_data_dir / "preferences.json"
        self._db_lock = threading.RLock()

    def loadWorkspace(self) -> dict[str, Any]:
        with self._db_lock:
            return self._load_workspace()

    def _load_workspace(self) -> dict[str, Any]:
        try:
            projects = {project["id"]: project for project in self.store.list_projects()}
            result: list[dict[str, Any]] = []

            for project_id, project in projects.items():
                for table in self.store.list_tables(project_id):
                    work_types = self.store.list_record_work_types(table["id"])
                    rows: list[dict[str, Any]] = []
                    for record in self.store.list_records(table["id"]):
                        values = dict(record["values"])
                        values["__record_id"] = str(record["id"])
                        work_type = work_types.get(record["id"])
                        if work_type and not values.get("tipo_obra"):
                            values["tipo_obra"] = work_type
                        rows.append(values)

                    updated_raw = str(table.get("updated_at") or "")
                    try:
                        updated = datetime.fromisoformat(updated_raw.replace("Z", "")).strftime("%d/%m/%Y")
                    except ValueError:
                        updated = updated_raw[:10]

                    result.append({
                        "id": str(table["id"]),
                        "name": table["name"],
                        "collection": project["name"],
                        "description": table.get("description") or "",
                        "rows": rows,
                        "updated": updated,
                        "source": "LOCAL",
                        "status": "Validada",
                        "columns": self.store.list_columns(table["id"]),
                    })

            return {"ok": True, "tables": result}
        except Exception as exc:
            return {"ok": False, "error": str(exc), "tables": []}

    def saveWorkspace(self, tables: list[dict[str, Any]]) -> dict[str, Any]:
        with self._db_lock:
            return self._save_workspace(tables)

    def _save_workspace(self, tables: list[dict[str, Any]]) -> dict[str, Any]:
        try:
            if not isinstance(tables, list):
                return {"ok": False, "error": "Formato inválido para a lista de tabelas."}

            projects = {project["name"]: project["id"] for project in self.store.list_projects()}
            existing_tables: dict[str, tuple[dict[str, Any], dict[str, Any]]] = {}
            for project in self.store.list_projects():
                for table in self.store.list_tables(project["id"]):
                    existing_tables[str(table["id"])] = (project, table)

            retained: set[str] = set()
            id_map: dict[str, str] = {}
            record_ids: dict[str, list[str]] = {}

            for item in tables:
                if not isinstance(item, dict):
                    continue
                raw_id = str(item.get("id") or "")
                name = str(item.get("name") or "").strip()
                collection = str(item.get("collection") or "Estruturas de concreto")
                if not raw_id or not name:
                    continue

                project_id = projects.get(collection)
                if project_id is None:
                    project_id = self.store.create_project(collection)
                    projects[collection] = project_id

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
                            db.execute(
                                "UPDATE workspace_tables SET project_id=? WHERE id=?",
                                (int(project_id), table_id),
                            )
                else:
                    table_id = self.store.create_table(
                        project_id, name, str(item.get("description", ""))
                    )
                id_map[raw_id] = str(table_id)

                schema = self.store.list_columns(table_id)
                schema_names = {column["name"] for column in schema}
                formula_names = {
                    column["name"] for column in schema if column.get("formula")
                }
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
                saved_record_ids: list[str] = []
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

            return {"ok": True, "id_map": id_map, "record_ids": record_ids}
        except Exception as exc:
            return {"ok": False, "error": str(exc)}

    def loadPreferences(self) -> dict[str, Any]:
        try:
            if self.preferences_file.exists():
                saved = json.loads(self.preferences_file.read_text(encoding="utf-8"))
                if isinstance(saved, dict):
                    return {**DEFAULT_PREFERENCES, **saved}
        except Exception:
            pass
        return dict(DEFAULT_PREFERENCES)

    def savePreferences(self, preferences: dict[str, Any]) -> dict[str, Any]:
        try:
            self.user_data_dir.mkdir(parents=True, exist_ok=True)
            temporary = self.preferences_file.with_suffix(".tmp")
            temporary.write_text(
                json.dumps(preferences, ensure_ascii=False, indent=2),
                encoding="utf-8",
            )
            temporary.replace(self.preferences_file)
            return {"ok": True}
        except Exception as exc:
            return {"ok": False, "error": str(exc)}


def _webview2_runtime_version() -> str | None:
    if os.name != "nt":
        return None
    try:
        import winreg
        client_id = r"{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}"
        locations = (
            (winreg.HKEY_CURRENT_USER, rf"Software\\Microsoft\\EdgeUpdate\\Clients\\{client_id}"),
            (winreg.HKEY_LOCAL_MACHINE, rf"SOFTWARE\\WOW6432Node\\Microsoft\\EdgeUpdate\\Clients\\{client_id}"),
            (winreg.HKEY_LOCAL_MACHINE, rf"SOFTWARE\\Microsoft\\EdgeUpdate\\Clients\\{client_id}"),
        )
        for root, path in locations:
            try:
                with winreg.OpenKey(root, path) as key:
                    version, _ = winreg.QueryValueEx(key, "pv")
                    if version and version != "0.0.0.0":
                        return str(version)
            except OSError:
                continue
    except Exception:
        return None
    return None


class CIO40WebWindow:
    """Desktop host: original React UI rendered by the installed Windows WebView2 runtime."""

    def __init__(self) -> None:
        try:
            import webview
        except Exception as exc:
            raise RuntimeError(f"Dependência pywebview indisponível: {exc}") from exc
        self.webview = webview
        frontend_root = Path(getattr(sys, "_MEIPASS", APP_DIR))
        frontend = frontend_root / "desktop_ui" / "app" / "dist" / "index.html"
        if not frontend.is_file():
            raise FileNotFoundError(f"Interface React não encontrada: {frontend}")

        self.bridge = CioLocalBridge()
        self.window = self.webview.create_window(
            title=f"CIO {APP_VERSION}",
            url=f"{frontend}?cioDesktop=1",
            js_api=self.bridge,
            width=1440,
            height=900,
            min_size=(1024, 680),
            resizable=True,
            background_color="#F5F7F5",
            text_select=True,
        )

    def show(self) -> int:
        if os.name == "nt" and not _webview2_runtime_version():
            message = (
                "O Microsoft Edge WebView2 Runtime não está instalado neste computador.\\n\\n"
                "Instale o Evergreen Runtime para o usuário atual (não execute o instalador como administrador).\\n"
                "https://developer.microsoft.com/microsoft-edge/webview2/"
            )
            if os.environ.get("CIO_WEBVIEW_SMOKE_TEST"):
                print(message, file=sys.stderr)
            else:
                ctypes.windll.user32.MessageBoxW(0, message, f"CIO {APP_VERSION}", 0x10)
            return 2

        self.webview.settings["ALLOW_DOWNLOADS"] = True
        self.webview.settings["OPEN_EXTERNAL_LINKS_IN_BROWSER"] = True
        self.webview.settings["OPEN_DEVTOOLS_IN_DEBUG"] = False
        storage_path = self.bridge.user_data_dir / "WebView2"
        storage_path.mkdir(parents=True, exist_ok=True)
        try:
            self.webview.start(
                gui="edgechromium",
                debug=False,
                http_server=True,
                private_mode=False,
                storage_path=str(storage_path),
            )
            return 0
        except Exception as exc:
            message = (
                "O CIO precisa do Microsoft Edge WebView2 Runtime e do .NET Framework 4.6.2 "
                "ou superior. O runtime WebView2 é pré-instalado na maioria dos Windows 10 "
                "e em todos os Windows 11.\n\n"
                f"Detalhe técnico: {exc}"
            )
            try:
                if os.environ.get("CIO_WEBVIEW_SMOKE_TEST"):
                    print(message, file=sys.stderr)
                elif os.name == "nt":
                    ctypes.windll.user32.MessageBoxW(0, message, f"CIO {APP_VERSION}", 0x10)
                else:
                    print(message, file=sys.stderr)
            except Exception:
                print(message, file=sys.stderr)
            return 1
