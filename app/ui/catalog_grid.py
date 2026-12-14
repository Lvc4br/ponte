"""Inline technical catalog editor used as the CIO main workspace."""

import json

from PySide6.QtCore import Qt
from PySide6.QtGui import QKeySequence
from PySide6.QtWidgets import (
    QApplication, QAbstractItemView, QHBoxLayout, QInputDialog, QLabel,
    QLineEdit, QListWidget, QListWidgetItem, QMessageBox, QPushButton,
    QTableWidget, QTableWidgetItem, QVBoxLayout, QWidget, QFileDialog,
    QHeaderView, QMenu,
)

from app.workspace.exchange import SpreadsheetExchange
from app.data.backup_manager import DatabaseBackupManager


class SpreadsheetGrid(QTableWidget):
    """Grid with keyboard navigation and tab-separated clipboard support."""

    def keyPressEvent(self, event):
        if event.matches(QKeySequence.StandardKey.Copy):
            indexes = self.selectedIndexes()
            if indexes:
                min_row, max_row = min(i.row() for i in indexes), max(i.row() for i in indexes)
                min_col, max_col = min(i.column() for i in indexes), max(i.column() for i in indexes)
                QApplication.clipboard().setText("\n".join(
                    "\t".join(
                        self.item(row, col).text() if self.item(row, col) else ""
                        for col in range(min_col, max_col + 1)
                    ) for row in range(min_row, max_row + 1)
                ))
            return
        if event.matches(QKeySequence.StandardKey.Paste):
            text = QApplication.clipboard().text()
            if text and self.currentRow() >= 0 and self.currentColumn() >= 0:
                start_row, start_col = self.currentRow(), self.currentColumn()
                for row_offset, line in enumerate(text.rstrip("\r\n").splitlines()):
                    row = start_row + row_offset
                    if row >= self.rowCount():
                        self.setRowCount(row + 1)
                    for col_offset, value in enumerate(line.split("\t")):
                        col = start_col + col_offset
                        if col >= self.columnCount():
                            break
                        item = self.item(row, col)
                        if item is not None and not (item.flags() & Qt.ItemFlag.ItemIsEditable):
                            continue
                        if item is None:
                            self.setItem(row, col, QTableWidgetItem(value))
                        else:
                            item.setText(value)
            return
        super().keyPressEvent(event)


class TechnicalCatalogPage(QWidget):
    """Table-first UI; project rows remain an internal legacy storage detail."""

    def __init__(self, store, parent=None):
        super().__init__(parent)
        self.store = store
        self.exchange = SpreadsheetExchange(store)
        self.tables = []
        self.columns = []
        self.project_id = None
        self.table_id = None
        self.loading = False
        self.dirty = False

        layout = QVBoxLayout(self)
        layout.setContentsMargins(0, 0, 0, 0)
        layout.setSpacing(10)

        heading = QHBoxLayout()
        heading.setSpacing(12)
        title_column = QVBoxLayout()
        title_column.setSpacing(2)
        self.table_title = QLabel("Selecione uma tabela")
        self.table_title.setObjectName("catalogTitle")
        self.table_meta = QLabel("A base técnica será exibida nesta área.")
        self.table_meta.setObjectName("mutedSmall")
        title_column.addWidget(self.table_title)
        title_column.addWidget(self.table_meta)
        heading.addLayout(title_column, 1)

        new_table_button = QPushButton("Nova tabela")
        new_table_button.setObjectName("primaryAction")
        new_table_button.clicked.connect(self.add_table)
        heading.addWidget(new_table_button)
        layout.addLayout(heading)

        toolbar = QHBoxLayout()
        self.search = QLineEdit()
        self.search.setPlaceholderText("Pesquisar nos registros da tabela selecionada…")
        self.search.textChanged.connect(self.apply_filter)
        toolbar.addWidget(self.search, 1)

        add_row_button = QPushButton("Nova linha")
        add_row_button.setObjectName("secondaryAction")
        add_row_button.clicked.connect(self.add_row)
        toolbar.addWidget(add_row_button)

        self.more_menu = QMenu(self)
        for label, callback in (
            ("Renomear tabela…", self.rename_table),
            ("Excluir tabela…", self.delete_table),
            ("Adicionar coluna…", self.add_column),
            ("Criar coluna calculada…", self.add_formula),
            ("Excluir coluna…", self.delete_column),
            ("Excluir linhas selecionadas…", self.delete_rows),
        ):
            self.more_menu.addAction(label, callback)
        self.more_menu.addSeparator()
        for label, callback in (
            ("Exportar CSV…", self.export_csv),
            ("Exportar Excel…", self.export_excel),
            ("Relacionar tabelas…", self.manage_relation),
        ):
            self.more_menu.addAction(label, callback)
        self.more_menu.addSeparator()
        for label, callback in (
            ("Criar backup…", self.create_backup),
            ("Verificar backup…", self.verify_backup),
            ("Restaurar backup…", self.restore_backup),
        ):
            self.more_menu.addAction(label, callback)
        more_button = QPushButton("Mais ações  ▾")
        more_button.setObjectName("secondaryAction")
        more_button.setMenu(self.more_menu)
        toolbar.addWidget(more_button)
        layout.addLayout(toolbar)

        body = QHBoxLayout()
        body.setSpacing(10)
        self.table_list = QListWidget()
        self.table_list.setMinimumWidth(165)
        self.table_list.setMaximumWidth(205)
        self.table_list.currentRowChanged.connect(self.select_table)
        body.addWidget(self.table_list)
        self.grid = SpreadsheetGrid()
        self.grid.setAlternatingRowColors(True)
        self.grid.setSortingEnabled(True)
        self.grid.setSelectionBehavior(QAbstractItemView.SelectionBehavior.SelectItems)
        self.grid.setSelectionMode(QAbstractItemView.SelectionMode.ExtendedSelection)
        self.grid.horizontalHeader().setSectionResizeMode(QHeaderView.ResizeMode.Interactive)
        self.grid.horizontalHeader().setStretchLastSection(True)
        self.grid.cellChanged.connect(self.cell_changed)
        body.addWidget(self.grid, 1)
        layout.addLayout(body, 1)

        self.status = QLabel("Duplo clique ou digite para editar; Enter/Tab navega; Ctrl+C/V copia e cola intervalos.")
        self.status.setObjectName("muted")
        layout.addWidget(self.status)
        self.refresh_tables()

    def _notify_catalog_changed(self):
        callback = getattr(self.parent(), "refresh_pages", None)
        if callback:
            callback()

    def refresh_tables(self, selected_id=None):
        current_id = selected_id if selected_id is not None else self.table_id
        self.tables = []
        for project in self.store.list_projects():
            self.tables.extend({**table, "project_id": project["id"]} for table in self.store.list_tables(project["id"]))
        self.table_list.blockSignals(True)
        self.table_list.clear()
        selected_index = -1
        for index, table in enumerate(self.tables):
            self.table_list.addItem(QListWidgetItem(table["name"]))
            if table["id"] == current_id:
                selected_index = index
        self.table_list.blockSignals(False)
        if selected_index < 0 and self.tables:
            selected_index = 0
        if selected_index >= 0:
            self.table_list.setCurrentRow(selected_index)
        else:
            self.table_id = self.project_id = None
            self.columns = []
            self.grid.setRowCount(0)
            self.grid.setColumnCount(0)
            self.table_title.setText("Nenhuma tabela cadastrada")
            self.table_meta.setText("Crie uma tabela para começar a organizar os dados.")
            self.status.setText("Nenhuma tabela cadastrada. Crie uma tabela para iniciar.")

    def select_table(self, index):
        if index < 0 or index >= len(self.tables):
            return
        if self.dirty:
            result = QMessageBox.question(
                self, "Edições pendentes",
                "Há valores inválidos ou linhas incompletas. Descartar essas edições?",
                QMessageBox.StandardButton.Yes | QMessageBox.StandardButton.No,
                QMessageBox.StandardButton.No,
            )
            if result != QMessageBox.StandardButton.Yes:
                self.table_list.blockSignals(True)
                self.table_list.setCurrentRow(next((i for i, t in enumerate(self.tables) if t["id"] == self.table_id), -1))
                self.table_list.blockSignals(False)
                return
        table = self.tables[index]
        self.dirty = False
        self.table_id, self.project_id = table["id"], table["project_id"]
        self.table_title.setText(table["name"])
        self.search.clear()
        self.refresh_grid()

    def refresh_grid(self):
        if self.table_id is None:
            return
        self.columns = self.store.list_columns(self.table_id)
        records = self.store.list_records(self.table_id)
        self.loading = True
        self.grid.clear()
        self.grid.setColumnCount(len(self.columns) + 1)
        self.grid.setHorizontalHeaderLabels(["ID"] + [f"{c['name']} · {c['data_type']}" for c in self.columns])
        self.grid.setColumnHidden(0, True)
        self.grid.setRowCount(len(records))
        for row, record in enumerate(records):
            self.grid.setItem(row, 0, QTableWidgetItem(str(record["id"])))
            for col, schema in enumerate(self.columns, start=1):
                value = record["values"].get(schema["name"])
                item = QTableWidgetItem("" if value is None else str(value))
                if schema.get("formula"):
                    item.setFlags(item.flags() & ~Qt.ItemFlag.ItemIsEditable)
                    item.setToolTip(f"Fórmula: {schema['formula']}")
                self.grid.setItem(row, col, item)
        self.loading = False
        self.apply_filter()
        self.table_title.setText(next((t["name"] for t in self.tables if t["id"] == self.table_id), "Tabela selecionada"))
        self.table_meta.setText(f"{len(records)} registros  ·  {len(self.columns)} colunas")
        self.status.setText(f"{len(records)} linha(s) · {len(self.columns)} coluna(s) · salvamento automático SQLite")

    def apply_filter(self, *_):
        query = self.search.text().strip().casefold()
        for row in range(self.grid.rowCount()):
            self.grid.setRowHidden(row, bool(query) and not any(
                query in (self.grid.item(row, col).text().casefold() if self.grid.item(row, col) else "")
                for col in range(1, self.grid.columnCount())
            ))

    @staticmethod
    def parse_value(raw, data_type):
        if raw == "":
            return None
        if data_type == "text":
            return raw
        if data_type == "integer":
            return int(raw)
        if data_type == "decimal":
            return float(raw.replace(",", "."))
        if data_type == "boolean":
            normalized = raw.strip().casefold()
            if normalized in {"true", "1", "sim", "yes"}:
                return True
            if normalized in {"false", "0", "não", "nao", "no"}:
                return False
            raise ValueError("Use sim/não ou verdadeiro/falso.")
        if data_type == "json":
            return json.loads(raw)
        return raw

    def cell_changed(self, row, col):
        if self.loading or col <= 0 or col > len(self.columns):
            return
        try:
            values = {}
            for index, schema in enumerate(self.columns, start=1):
                if schema.get("formula"):
                    continue
                item = self.grid.item(row, index)
                values[schema["name"]] = self.parse_value(item.text() if item else "", schema["data_type"])
            id_item = self.grid.item(row, 0)
            if id_item is None or not id_item.text():
                record_id = self.store.insert_record(self.table_id, values)
                self.loading = True
                self.grid.setItem(row, 0, QTableWidgetItem(str(record_id)))
                self.loading = False
            else:
                self.store.update_record(int(id_item.text()), values)
            self.dirty = False
            self.status.setText("Alteração salva no SQLite.")
        except Exception as exc:
            self.dirty = True
            self.status.setText(f"Edição pendente — {exc}")

    def add_table(self):
        name, accepted = QInputDialog.getText(self, "Nova tabela", "Nome da tabela:")
        if not accepted:
            return
        try:
            project_id = self.ensure_internal_collection()
            table_id = self.store.create_table(project_id, name)
            self.refresh_tables(table_id)
            self._notify_catalog_changed()
        except Exception as exc:
            QMessageBox.warning(self, "Tabela", str(exc))

    def rename_table(self):
        if self.table_id is None:
            return
        current = self.table_list.currentItem().text()
        name, accepted = QInputDialog.getText(self, "Renomear tabela", "Nome:", text=current)
        if accepted:
            try:
                self.store.update_table(self.table_id, name=name)
                self.refresh_tables(self.table_id)
                self._notify_catalog_changed()
            except Exception as exc:
                QMessageBox.warning(self, "Tabela", str(exc))

    def ensure_internal_collection(self):
        projects = self.store.list_projects()
        base = next((project for project in projects if project["name"].casefold() == "base t\u00e9cnica".casefold()), None)
        return base["id"] if base else self.store.create_project("Base t\u00e9cnica")

    def delete_table(self):
        if self.table_id is None:
            return
        if QMessageBox.question(self, "Excluir tabela", "A tabela e todos os seus registros serão excluídos. Continuar?") != QMessageBox.StandardButton.Yes:
            return
        self.store.delete_table(self.table_id)
        self.table_id = None
        self.refresh_tables()
        self._notify_catalog_changed()

    def add_column(self):
        if self.table_id is None:
            QMessageBox.information(self, "Coluna", "Crie ou selecione uma tabela primeiro.")
            return
        name, accepted = QInputDialog.getText(self, "Nova coluna", "Nome:")
        if not accepted:
            return
        kind, accepted = QInputDialog.getItem(self, "Tipo da coluna", "Tipo:", ["text", "integer", "decimal", "boolean", "date", "datetime", "json"], 0, False)
        if accepted:
            try:
                self.store.add_column(self.table_id, name, kind)
                self.refresh_grid()
                self._notify_catalog_changed()
            except Exception as exc:
                QMessageBox.warning(self, "Coluna", str(exc))

    def add_formula(self):
        if self.table_id is None:
            return
        name, accepted = QInputDialog.getText(self, "Coluna calculada", "Nome:")
        if not accepted:
            return
        formula, accepted = QInputDialog.getText(self, "Fórmula", "Expressão (ex.: [Quantidade] * [Preço]):")
        if not accepted:
            return
        kind, accepted = QInputDialog.getItem(self, "Tipo do resultado", "Tipo:", ["decimal", "integer", "text", "boolean", "date", "datetime", "json"], 0, False)
        if accepted:
            try:
                self.store.add_column(self.table_id, name, kind, formula=formula)
                self.refresh_grid()
                self._notify_catalog_changed()
            except Exception as exc:
                QMessageBox.warning(self, "Fórmula", str(exc))

    def delete_column(self):
        if self.table_id is None or not self.columns:
            return
        names = [column["name"] for column in self.columns]
        name, accepted = QInputDialog.getItem(self, "Excluir coluna", "Coluna:", names, 0, False)
        if not accepted:
            return
        column = next(c for c in self.columns if c["name"] == name)
        if QMessageBox.question(self, "Excluir coluna", f"Excluir '{name}' e seus valores?") != QMessageBox.StandardButton.Yes:
            return
        try:
            self.store.delete_column(column["id"])
            self.refresh_grid()
            self._notify_catalog_changed()
        except Exception as exc:
            QMessageBox.warning(self, "Coluna", str(exc))

    def add_row(self):
        if self.table_id is None or not self.columns:
            QMessageBox.information(self, "Linha", "Crie uma tabela e suas colunas primeiro.")
            return
        row = self.grid.rowCount()
        self.loading = True
        self.grid.insertRow(row)
        self.grid.setItem(row, 0, QTableWidgetItem(""))
        for col, schema in enumerate(self.columns, start=1):
            item = QTableWidgetItem("" if schema.get("default") is None else str(schema["default"]))
            if schema.get("formula"):
                item.setFlags(item.flags() & ~Qt.ItemFlag.ItemIsEditable)
            self.grid.setItem(row, col, item)
        self.loading = False
        self.grid.setCurrentCell(row, 1)
        self.grid.editItem(self.grid.item(row, 1))
        self.status.setText("Linha em edição; preencha os campos obrigatórios para salvar.")

    def delete_rows(self):
        rows = sorted({index.row() for index in self.grid.selectedIndexes()}, reverse=True)
        ids = [self.grid.item(row, 0).text() for row in rows if self.grid.item(row, 0) and self.grid.item(row, 0).text()]
        if not ids:
            return
        if QMessageBox.question(self, "Excluir linhas", f"Excluir {len(ids)} registro(s) selecionado(s)?") != QMessageBox.StandardButton.Yes:
            return
        for record_id in ids:
            self.store.delete_record(int(record_id))
        self.refresh_grid()
        self._notify_catalog_changed()

    def import_csv(self):
        path, _ = QFileDialog.getOpenFileName(self, "Importar CSV", "", "CSV (*.csv)")
        if not path:
            return
        try:
            table_id = self.exchange.import_csv(self.ensure_internal_collection(), path)
            self.refresh_tables(table_id)
            self._notify_catalog_changed()
        except Exception as exc:
            QMessageBox.warning(self, "Importação CSV", str(exc))

    def import_excel(self):
        path, _ = QFileDialog.getOpenFileName(self, "Importar Excel", "", "Excel (*.xlsx *.xlsm *.xls *.xlsb)")
        if not path:
            return
        try:
            from pathlib import Path
            ext = Path(path).suffix.casefold()
            if ext == ".xls":
                preview = self.exchange.preview_xls(path, limit=3)
            elif ext == ".xlsb":
                preview = self.exchange.preview_xlsb(path, limit=3)
            else:
                preview = self.exchange.preview_xlsx(path, limit=3)
            if QMessageBox.question(self, "Prévia do Excel", f"{preview['file_name']}\nAbas: {len(preview['sheets'])}\nImportar como tabelas?") != QMessageBox.StandardButton.Yes:
                return
            if ext == ".xls":
                project_id = self.ensure_internal_collection()
                created = self.exchange.import_xls(project_id, path)
            elif ext == ".xlsb":
                project_id = self.ensure_internal_collection()
                created = self.exchange.import_xlsb(project_id, path)
            else:
                project_id = self.ensure_internal_collection()
                created = self.exchange.import_xlsx(project_id, path)
            self.refresh_tables(created[0] if created else None)
            if created:
                self._notify_catalog_changed()
        except Exception as exc:
            QMessageBox.warning(self, "Importação Excel", str(exc))

    def export_csv(self):
        if self.table_id is None:
            return
        path, _ = QFileDialog.getSaveFileName(self, "Exportar CSV", "", "CSV (*.csv)")
        if path:
            try:
                self.exchange.export_csv(self.table_id, path)
            except Exception as exc:
                QMessageBox.warning(self, "Exportação CSV", str(exc))

    def export_excel(self):
        if self.table_id is None:
            return
        path, _ = QFileDialog.getSaveFileName(self, "Exportar Excel", "", "Excel (*.xlsx)")
        if path:
            try:
                self.exchange.export_xlsx(self.table_id, path)
            except Exception as exc:
                QMessageBox.warning(self, "Exportação Excel", str(exc))

    def manage_relation(self):
        if self.table_id is None:
            return
        tables = self.store.list_tables(self.project_id)
        source_columns = self.store.list_columns(self.table_id)
        if len(tables) < 2 or not source_columns:
            QMessageBox.information(self, "Relacionamentos", "Crie pelo menos duas tabelas e colunas compatíveis.")
            return
        source_labels = [f"{c['name']} · {c['data_type']}" for c in source_columns]
        source, ok = QInputDialog.getItem(self, "Relacionar", "Coluna de origem:", source_labels, 0, False)
        if not ok:
            return
        source_column = source_columns[source_labels.index(source)]
        targets = [t for t in tables if t["id"] != self.table_id]
        target_labels = [t["name"] for t in targets]
        target_name, ok = QInputDialog.getItem(self, "Relacionar", "Tabela de destino:", target_labels, 0, False)
        if not ok:
            return
        target = targets[target_labels.index(target_name)]
        compatible = [c for c in self.store.list_columns(target["id"]) if c["data_type"] == source_column["data_type"]]
        if not compatible:
            QMessageBox.warning(self, "Relacionar", "Não há coluna de tipo compatível.")
            return
        target_labels = [c["name"] for c in compatible]
        target_column, ok = QInputDialog.getItem(self, "Relacionar", "Coluna de destino:", target_labels, 0, False)
        if not ok:
            return
        relation_type, ok = QInputDialog.getItem(self, "Relacionar", "Tipo:", ["many_to_one", "one_to_one", "one_to_many", "many_to_many"], 0, False)
        if ok:
            try:
                self.store.create_relation(self.project_id, self.table_id, source_column["id"], target["id"], compatible[target_labels.index(target_column)]["id"], relation_type)
                self.status.setText("Relacionamento salvo.")
                self._notify_catalog_changed()
            except Exception as exc:
                QMessageBox.warning(self, "Relacionar", str(exc))

    def create_backup(self):
        path, _ = QFileDialog.getSaveFileName(self, "Criar backup CIO", "CIO-backup.sqlite3", "Banco SQLite (*.sqlite3)")
        if not path:
            return
        try:
            result = DatabaseBackupManager(self.store.path).create_backup(path)
            QMessageBox.information(self, "Backup", f"Integridade: {result['integrity']}\nSHA-256: {result['sha256']}")
        except Exception as exc:
            QMessageBox.critical(self, "Backup", str(exc))

    def verify_backup(self):
        path, _ = QFileDialog.getOpenFileName(self, "Verificar backup CIO", "", "Banco SQLite (*.sqlite3)")
        if path:
            try:
                result = DatabaseBackupManager(self.store.path).verify_backup(path)
                QMessageBox.information(self, "Backup íntegro", f"Integridade: {result['integrity']}\nSHA-256: {result['sha256']}")
            except Exception as exc:
                QMessageBox.critical(self, "Backup inválido", str(exc))

    def restore_backup(self):
        path, _ = QFileDialog.getOpenFileName(self, "Selecionar backup CIO", "", "Banco SQLite (*.sqlite3)")
        if not path:
            return
        answer = QMessageBox.warning(
            self, "Confirmar restauração",
            "O catálogo atual será substituído após criar um backup de segurança. Restaurar?",
            QMessageBox.StandardButton.Yes | QMessageBox.StandardButton.No,
            QMessageBox.StandardButton.No,
        )
        if answer != QMessageBox.StandardButton.Yes:
            return
        try:
            result = DatabaseBackupManager(self.store.path).restore(path)
            self.store = type(self.store)(self.store.path)
            self.exchange = SpreadsheetExchange(self.store)
            parent = self.parent()
            if parent is not None and hasattr(parent, "store"):
                parent.store = self.store
            self.refresh_tables(self.table_id)
            self._notify_catalog_changed()
            safety = result.get("safety_backup")
            QMessageBox.information(self, "Restauração concluída", f"Integridade: {result['integrity']}\nBackup de segurança: {safety['path'] if safety else 'não necessário'}")
        except Exception as exc:
            QMessageBox.critical(self, "Falha na restauração", str(exc))
