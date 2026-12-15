"""CIO 0.4.0 desktop shell: Lovable visual language adapted to the local PySide6 app.

The existing SQLite store and real import/export/report workflows remain authoritative.
This module changes presentation and adds analysis affordances without replacing data logic.
"""
from __future__ import annotations

from PySide6.QtCore import Qt
from PySide6.QtGui import QAction, QKeySequence, QShortcut
from PySide6.QtWidgets import (
    QAbstractItemView, QCheckBox, QComboBox, QDialog, QDialogButtonBox, QFrame, QGridLayout, QHBoxLayout, QLineEdit,
    QLabel, QMenu, QMessageBox, QPushButton, QSizePolicy, QTableWidget,
    QTableWidgetItem, QVBoxLayout, QWidget, QHeaderView,
)

from app.version import APP_VERSION
from app.ui.ponte_shell import PonteMainWindow, Panel
from app.ui.catalog_grid import TechnicalCatalogPage
from app.workspace.analysis import parse_analysis_number


V040_NAVIGATION = (
    ("Tabelas de engenharia", "▦"),
    ("Importar dados", "⇧"),
    ("Análise de engenharia", "⌕"),
    ("Relatórios", "▤"),
    ("Preferências", "⚙"),
)



class CIO40CatalogPage(TechnicalCatalogPage):
    """Lovable-style catalog overview backed by the real local SQLite workspace."""

    def __init__(self, store, parent=None):
        super().__init__(store, parent)
        self._build_lovable_catalog()

    def _build_lovable_catalog(self):
        # Keep the inherited editor and its database operations alive, but replace
        # its legacy table-first presentation with the approved catalog overview.
        for widget in self.findChildren(QWidget):
            if widget is not self:
                widget.hide()
        layout = self.layout()
        while layout.count():
            layout.takeAt(0)

        self.setObjectName("cioCatalogPage")
        layout.setContentsMargins(0, 0, 0, 0)
        layout.setSpacing(16)

        heading = QHBoxLayout()
        title_box = QVBoxLayout()
        eyebrow = QLabel("CATÁLOGO TÉCNICO")
        eyebrow.setObjectName("v040Eyebrow")
        title = QLabel("Tabelas de engenharia")
        title.setObjectName("v040PageHeading")
        subtitle = QLabel("Uma base organizada. Mais clareza para suas decisões.")
        subtitle.setObjectName("v040Muted")
        title_box.addWidget(eyebrow)
        title_box.addWidget(title)
        title_box.addWidget(subtitle)
        heading.addLayout(title_box, 1)

        import_button = QPushButton("Importar dados")
        import_button.setObjectName("v040Secondary")
        import_button.clicked.connect(lambda: self._navigate_to("Importar dados"))
        heading.addWidget(import_button)
        create_button = QPushButton("+  Nova tabela")
        create_button.setObjectName("primaryAction")
        create_button.clicked.connect(self.add_table)
        heading.addWidget(create_button)
        layout.addLayout(heading)

        self.v040_metrics = {}
        metrics_frame = QFrame()
        metrics_frame.setObjectName("v040CatalogStats")
        metrics_layout = QHBoxLayout(metrics_frame)
        metrics_layout.setContentsMargins(14, 12, 14, 12)
        metrics_layout.setSpacing(14)
        for key, caption in (
            ("tables", "TABELAS NA BASE"),
            ("collections", "COLEÇÕES TÉCNICAS"),
            ("records", "REGISTROS DISPONÍVEIS"),
            ("columns", "COLUNAS DA TABELA"),
        ):
            group = QVBoxLayout()
            label = QLabel(caption)
            label.setObjectName("v040MetricCaption")
            value = QLabel("0")
            value.setObjectName("v040MetricValue")
            group.addWidget(label)
            group.addWidget(value)
            metrics_layout.addLayout(group, 1)
            self.v040_metrics[key] = value
        layout.addWidget(metrics_frame)

        collections_heading = QHBoxLayout()
        section_title = QLabel("Coleções técnicas")
        section_title.setObjectName("v040SectionTitle")
        collections_heading.addWidget(section_title)
        collections_heading.addStretch(1)
        all_collections = QPushButton("Ver todas")
        all_collections.setObjectName("v040TextButton")
        all_collections.clicked.connect(lambda: self._set_collection(None))
        collections_heading.addWidget(all_collections)
        layout.addLayout(collections_heading)

        self.v040_collection_cards = QHBoxLayout()
        self.v040_collection_cards.setSpacing(10)
        layout.addLayout(self.v040_collection_cards)

        panel = QFrame()
        panel.setObjectName("v040CatalogPanel")
        panel_layout = QVBoxLayout(panel)
        panel_layout.setContentsMargins(0, 0, 0, 0)
        panel_layout.setSpacing(0)
        toolbar = QHBoxLayout()
        toolbar.setContentsMargins(14, 12, 14, 12)
        self.catalog_collection_filter = QComboBox()
        self.catalog_collection_filter.addItem("Todas as coleções", None)
        self.catalog_collection_filter.currentIndexChanged.connect(self._refresh_catalog_rows)
        self.catalog_search = QLineEdit()
        self.catalog_search.setPlaceholderText("Buscar por nome, coleção ou descrição...")
        self.catalog_search.textChanged.connect(self._refresh_catalog_rows)
        toolbar.addWidget(self.catalog_collection_filter)
        toolbar.addWidget(self.catalog_search, 1)
        panel_layout.addLayout(toolbar)

        self.catalog_table = QTableWidget(0, 5)
        self.catalog_table.setHorizontalHeaderLabels(
            ["Nome da tabela", "Coleção", "Registros", "Atualização", "Disponibilidade"]
        )
        self.catalog_table.setObjectName("v040CatalogTable")
        self.catalog_table.setAlternatingRowColors(True)
        self.catalog_table.setSelectionBehavior(QAbstractItemView.SelectionBehavior.SelectRows)
        self.catalog_table.setSelectionMode(QAbstractItemView.SelectionMode.SingleSelection)
        self.catalog_table.setEditTriggers(QAbstractItemView.EditTrigger.NoEditTriggers)
        self.catalog_table.verticalHeader().setVisible(False)
        self.catalog_table.horizontalHeader().setSectionResizeMode(0, QHeaderView.ResizeMode.Stretch)
        for column in range(1, 5):
            self.catalog_table.horizontalHeader().setSectionResizeMode(
                column, QHeaderView.ResizeMode.ResizeToContents
            )
        self.catalog_table.cellDoubleClicked.connect(self._open_selected_table)
        panel_layout.addWidget(self.catalog_table, 1)
        layout.addWidget(panel, 1)

        self.catalog_footer = QLabel("Dados locais · alterações são salvas diretamente no SQLite.")
        self.catalog_footer.setObjectName("v040Muted")
        layout.addWidget(self.catalog_footer)

        self._v040_refresh_collection_options()
        self._v040_refresh_collection_cards()
        self._refresh_catalog_rows()
        self._v040_update_metrics()

    def _navigate_to(self, name):
        window = self.window()
        if hasattr(window, "navigate"):
            window.navigate(name)

    def _set_collection(self, project_id):
        index = self.catalog_collection_filter.findData(project_id)
        self.catalog_collection_filter.setCurrentIndex(max(0, index))

    def _v040_refresh_collection_options(self):
        if not hasattr(self, "catalog_collection_filter"):
            return
        selected = self.catalog_collection_filter.currentData()
        self.catalog_collection_filter.blockSignals(True)
        self.catalog_collection_filter.clear()
        self.catalog_collection_filter.addItem("Todas as coleções", None)
        for project in self.store.list_projects():
            self.catalog_collection_filter.addItem(project["name"], project["id"])
        index = self.catalog_collection_filter.findData(selected)
        self.catalog_collection_filter.setCurrentIndex(max(0, index))
        self.catalog_collection_filter.blockSignals(False)

    def _v040_refresh_collection_cards(self):
        while self.v040_collection_cards.count():
            item = self.v040_collection_cards.takeAt(0)
            widget = item.widget()
            if widget:
                widget.deleteLater()
        projects = self.store.list_projects()
        for project in projects[:4]:
            count = len(self.store.list_tables(project["id"]))
            button = QPushButton(f"▦   {project['name']}\n     {count} tabela(s)")
            button.setObjectName("v040CollectionCard")
            button.setMinimumHeight(58)
            button.clicked.connect(
                lambda checked=False, pid=project["id"]: self._set_collection(pid)
            )
            self.v040_collection_cards.addWidget(button, 1)
        if not projects:
            empty = QLabel("As coleções aparecerão aqui quando você criar ou importar tabelas.")
            empty.setObjectName("v040Muted")
            self.v040_collection_cards.addWidget(empty)
        self.v040_collection_cards.addStretch(1)

    def _refresh_catalog_rows(self, *_):
        if not hasattr(self, "catalog_table"):
            return
        selected = self.catalog_collection_filter.currentData()
        query = self.catalog_search.text().strip().casefold()
        rows = []
        for table in self.tables:
            project = next((p for p in self.store.list_projects() if p["id"] == table["project_id"]), None)
            collection = project["name"] if project else "Sem coleção"
            if selected is not None and table["project_id"] != selected:
                continue
            if query and query not in f"{table['name']} {collection}".casefold():
                continue
            records = self.store.list_records(table["id"])
            rows.append((table, collection, len(records)))
        self.catalog_table.setRowCount(len(rows))
        for row_index, (table, collection, record_count) in enumerate(rows):
            values = (table["name"], collection, str(record_count), "—", "Disponível")
            for column, value in enumerate(values):
                item = QTableWidgetItem(value)
                if column == 2:
                    item.setTextAlignment(Qt.AlignmentFlag.AlignRight | Qt.AlignmentFlag.AlignVCenter)
                self.catalog_table.setItem(row_index, column, item)
            self.catalog_table.item(row_index, 0).setData(Qt.ItemDataRole.UserRole, table["id"])
        self.catalog_footer.setText(
            f"{len(rows)} tabela(s) exibida(s) · Base local SQLite · duplo clique para abrir a tabela."
        )

    def _open_selected_table(self, row, _column):
        item = self.catalog_table.item(row, 0)
        if item is None:
            return
        table_id = item.data(Qt.ItemDataRole.UserRole)
        index = next((i for i, table in enumerate(self.tables) if table["id"] == table_id), -1)
        if index >= 0:
            self.table_list.setCurrentRow(index)
            self._navigate_to("Análise de engenharia")

    def refresh_tables(self, selected_id=None):
        super().refresh_tables(selected_id)
        if hasattr(self, "catalog_table"):
            self._v040_refresh_collection_options()
            self._v040_refresh_collection_cards()
            self._refresh_catalog_rows()
            self._v040_update_metrics()

    def select_table(self, index):
        super().select_table(index)
        if hasattr(self, "v040_metrics"):
            self._v040_update_metrics()

    def _v040_update_metrics(self):
        if not hasattr(self, "v040_metrics"):
            return
        self.v040_metrics["tables"].setText(str(len(self.tables)))
        self.v040_metrics["collections"].setText(str(len(self.store.list_projects())))
        total_records = sum(len(self.store.list_records(table["id"])) for table in self.tables)
        self.v040_metrics["records"].setText(f"{total_records:,}".replace(",", "."))
        self.v040_metrics["columns"].setText(str(len(self.columns)))


class CIO40MainWindow(PonteMainWindow):
    """Modernized shell and engineering analysis experience for CIO 0.4.0."""

    def __init__(self, store=None):
        super().__init__(store=store)
        self.theme = str(self.settings.value("appearance/cio_v040_theme", "light")).casefold()
        if self.theme not in {"light", "dark"}:
            self.theme = "light"
        self.setWindowTitle("CIO — Catálogo de Informações de Obras")
        self.setMinimumSize(1024, 680)
        self._v040_sidebar_mode = str(self.settings.value("appearance/sidebar", "expanded"))
        if self._v040_sidebar_mode not in {"expanded", "compact", "hidden"}:
            self._v040_sidebar_mode = "expanded"
        self._v040_density = str(self.settings.value("appearance/density", "comfortable"))
        self._v040_high_contrast = self.settings.value("appearance/high_contrast", False, type=bool)
        self._v040_build_preferences_page()
        self._v040_build_shell()
        self.navigate("Tabelas de engenharia")

    def _catalog_page(self):
        return CIO40CatalogPage(self.store, self)

    def _v040_build_preferences_page(self):
        page = QWidget()
        layout = QVBoxLayout(page)
        layout.setContentsMargins(0, 0, 0, 0)
        layout.setSpacing(14)

        heading = QLabel("Preferências")
        heading.setObjectName("v040PageHeading")
        description = QLabel(
            "Configure a aparência e acesse ferramentas de segurança da base local."
        )
        description.setObjectName("v040Muted")
        layout.addWidget(heading)
        layout.addWidget(description)

        appearance = Panel("APARÊNCIA")
        appearance.body.setSpacing(12)
        theme_row = QHBoxLayout()
        theme_label = QLabel("Tema da aplicação")
        theme_label.setObjectName("v040Body")
        self.v040_theme_combo = QComboBox()
        self.v040_theme_combo.addItem("Claro", "light")
        self.v040_theme_combo.addItem("Escuro", "dark")
        self.v040_theme_combo.setCurrentIndex(
            max(0, self.v040_theme_combo.findData(self.theme))
        )
        self.v040_theme_combo.currentIndexChanged.connect(self._v040_change_theme)
        theme_row.addWidget(theme_label, 1)
        theme_row.addWidget(self.v040_theme_combo)
        appearance.body.addLayout(theme_row)

        sidebar_row = QHBoxLayout()
        sidebar_label = QLabel("Menu lateral")
        sidebar_label.setObjectName("v040Body")
        self.v040_sidebar_combo = QComboBox()
        self.v040_sidebar_combo.addItem("Expandido", "expanded")
        self.v040_sidebar_combo.addItem("Compacto", "compact")
        self.v040_sidebar_combo.addItem("Oculto", "hidden")
        self.v040_sidebar_combo.setCurrentIndex(max(0, self.v040_sidebar_combo.findData(self._v040_sidebar_mode)))
        self.v040_sidebar_combo.currentIndexChanged.connect(self._v040_change_sidebar)
        sidebar_row.addWidget(sidebar_label, 1)
        sidebar_row.addWidget(self.v040_sidebar_combo)
        appearance.body.addLayout(sidebar_row)

        density_row = QHBoxLayout()
        density_label = QLabel("Densidade da interface")
        density_label.setObjectName("v040Body")
        self.v040_density_combo = QComboBox()
        self.v040_density_combo.addItem("Confortável", "comfortable")
        self.v040_density_combo.addItem("Compacta", "compact")
        self.v040_density_combo.setCurrentIndex(max(0, self.v040_density_combo.findData(self._v040_density)))
        self.v040_density_combo.currentIndexChanged.connect(self._v040_change_density)
        density_row.addWidget(density_label, 1)
        density_row.addWidget(self.v040_density_combo)
        appearance.body.addLayout(density_row)

        self.v040_contrast_check = QCheckBox("Aumentar contraste dos elementos")
        self.v040_contrast_check.setChecked(self._v040_high_contrast)
        self.v040_contrast_check.toggled.connect(self._v040_change_contrast)
        appearance.body.addWidget(self.v040_contrast_check)
        layout.addWidget(appearance)

        security = Panel(
            "BASE LOCAL E SEGURANÇA",
            "Os dados permanecem no armazenamento local configurado para esta instalação.",
        )
        actions = QGridLayout()
        for index, (label, callback) in enumerate((
            ("Criar backup", self.create_backup),
            ("Verificar backup", self.verify_backup),
            ("Restaurar backup", self.restore_backup),
        )):
            button = QPushButton(label)
            button.setObjectName("v040Secondary")
            button.setMinimumHeight(38)
            button.clicked.connect(callback)
            actions.addWidget(button, index // 2, index % 2)
        security.body.addLayout(actions)
        layout.addWidget(security)

        about = Panel("SOBRE O CIO")
        about_label = QLabel(
            f"CIO — Catálogo de Informações de Obras\n"
            f"Versão {APP_VERSION} · Aplicação desktop local\n"
            "EGT Engenharia"
        )
        about_label.setObjectName("v040Muted")
        about_label.setWordWrap(True)
        about.body.addWidget(about_label)
        layout.addWidget(about)
        layout.addStretch(1)

        self.pages["Preferências"] = page
        self.stack.addWidget(page)

    def _v040_build_shell(self):
        old_root = self.takeCentralWidget()
        root = QWidget()
        root.setObjectName("v040Root")
        root_layout = QHBoxLayout(root)
        root_layout.setContentsMargins(0, 0, 0, 0)
        root_layout.setSpacing(0)

        self.v040_sidebar = QFrame()
        self.v040_sidebar.setObjectName("v040Sidebar")
        self.v040_sidebar.setFixedWidth(234)
        sidebar_layout = QVBoxLayout(self.v040_sidebar)
        sidebar_layout.setContentsMargins(14, 0, 14, 14)
        sidebar_layout.setSpacing(6)

        brand = QLabel("cio<span>.</span>")
        brand.setTextFormat(Qt.TextFormat.RichText)
        brand.setObjectName("v040Brand")
        brand_subtitle = QLabel("ENGENHARIA  ·  DADOS")
        brand_subtitle.setObjectName("v040BrandSub")
        sidebar_layout.addWidget(brand)
        sidebar_layout.addWidget(brand_subtitle)
        sidebar_layout.addSpacing(18)

        section = QLabel("ESTAÇÃO DE TRABALHO")
        section.setObjectName("v040SidebarSection")
        sidebar_layout.addWidget(section)
        self.v040_nav_buttons = {}
        for title, symbol in V040_NAVIGATION:
            button = QPushButton(f"{symbol}    {title}")
            button.setObjectName("v040NavButton")
            button.setCheckable(True)
            button.setMinimumHeight(40)
            button.setCursor(Qt.CursorShape.PointingHandCursor)
            button.clicked.connect(lambda checked=False, name=title: self.navigate(name))
            sidebar_layout.addWidget(button)
            self.v040_nav_buttons[title] = button

        sidebar_layout.addStretch(1)
        local_card = QFrame()
        self.v040_local_card = local_card
        local_card.setObjectName("v040LocalCard")
        local_layout = QVBoxLayout(local_card)
        local_layout.setContentsMargins(11, 10, 11, 10)
        local_title = QLabel("●  Estação local")
        local_title.setObjectName("v040LocalTitle")
        local_detail = QLabel("Dados armazenados neste dispositivo")
        local_detail.setObjectName("v040LocalDetail")
        local_detail.setWordWrap(True)
        local_layout.addWidget(local_title)
        local_layout.addWidget(local_detail)
        sidebar_layout.addWidget(local_card)

        privacy = QLabel("◈  AMBIENTE LOCAL · SEM NUVEM")
        privacy.setObjectName("v040Privacy")
        sidebar_layout.addWidget(privacy)
        brand_footer = QLabel(f"EGT / Engenharia\nCIO v{APP_VERSION}")
        brand_footer.setObjectName("v040SidebarFooter")
        sidebar_layout.addWidget(brand_footer)

        main = QWidget()
        main.setObjectName("v040Main")
        main_layout = QVBoxLayout(main)
        main_layout.setContentsMargins(0, 0, 0, 0)
        main_layout.setSpacing(0)

        topbar = QFrame()
        topbar.setObjectName("v040Topbar")
        top_layout = QHBoxLayout(topbar)
        top_layout.setContentsMargins(21, 0, 27, 0)
        top_layout.setSpacing(12)
        self.v040_menu_button = QPushButton("☰")
        self.v040_menu_button.setObjectName("v040IconButton")
        self.v040_menu_button.setToolTip("Recolher ou expandir o menu")
        self.v040_menu_button.clicked.connect(self._v040_toggle_sidebar)
        top_layout.addWidget(self.v040_menu_button)
        divider = QFrame()
        divider.setObjectName("v040Divider")
        divider.setFixedSize(1, 20)
        top_layout.addWidget(divider)
        self._v040_title = QLabel("Análise de engenharia")
        self._v040_title.setObjectName("v040TopbarTitle")
        top_layout.addWidget(self._v040_title, 1)
        local_status = QLabel("●  Base local")
        local_status.setObjectName("v040TopbarStatus")
        top_layout.addWidget(local_status)
        self.v040_theme_button = QPushButton("☾")
        self.v040_theme_button.setObjectName("v040IconButton")
        self.v040_theme_button.setToolTip("Alternar tema")
        self.v040_theme_button.clicked.connect(self.toggle_theme)
        top_layout.addWidget(self.v040_theme_button)
        about_button = QPushButton("?")
        about_button.setObjectName("v040IconButton")
        about_button.setToolTip("Sobre o CIO")
        about_button.clicked.connect(self._v040_about)
        top_layout.addWidget(about_button)
        topbar.setFixedHeight(62)
        main_layout.addWidget(topbar)

        content_host = QWidget()
        content_host.setObjectName("v040ContentHost")
        content_layout = QVBoxLayout(content_host)
        content_layout.setContentsMargins(32, 28, 32, 20)
        content_layout.setSpacing(0)
        self.stack.setParent(content_host)
        self.stack.setSizePolicy(QSizePolicy.Policy.Expanding, QSizePolicy.Policy.Expanding)
        content_layout.addWidget(self.stack, 1)
        main_layout.addWidget(content_host, 1)

        footer = QFrame()
        footer.setObjectName("v040Footer")
        footer_layout = QHBoxLayout(footer)
        footer_layout.setContentsMargins(24, 0, 24, 0)
        footer_label = QLabel("●  Tudo pronto  |  Base de dados local")
        footer_label.setObjectName("v040FooterText")
        footer_version = QLabel(f"Dados sob controle local  ·  CIO v{APP_VERSION}")
        footer_version.setObjectName("v040FooterText")
        footer_layout.addWidget(footer_label)
        footer_layout.addStretch(1)
        footer_layout.addWidget(footer_version)
        footer.setFixedHeight(31)
        main_layout.addWidget(footer)

        root_layout.addWidget(self.v040_sidebar)
        root_layout.addWidget(main, 1)
        self.setCentralWidget(root)
        if old_root is not None:
            old_root.deleteLater()
        self.setStyleSheet(self._v040_stylesheet())
        self._v040_apply_sidebar_mode()
        self._v040_apply_density()
        self._v040_install_shortcuts()
        self._v040_sync_navigation()

    def _v040_stylesheet(self):
        dark = self.theme == "dark"
        if dark:
            c = {
                "window": "#202522", "surface": "#292f2b", "surface_alt": "#303832",
                "sidebar": "#202622", "text": "#e8eee9", "muted": "#a5b1a8",
                "border": "#414c44", "primary": "#8ab89d", "selection": "#35483b",
                "header": "#303832", "input": "#252c27", "accent": "#34483a",
                "success": "#8ab89d", "shadow": "rgba(0,0,0,0.22)",
            }
        else:
            c = {
                "window": "#f7f8f6", "surface": "#ffffff", "surface_alt": "#f5f7f5",
                "sidebar": "#f1f4f0", "text": "#343d37", "muted": "#7b867e",
                "border": "#e1e7e1", "primary": "#356b50", "selection": "#e5f0e8",
                "header": "#f7f9f7", "input": "#ffffff", "accent": "#e8f1e9",
                "success": "#397653", "shadow": "rgba(35,55,40,0.07)",
            }
        if self._v040_high_contrast:
            c["text"] = "#111111" if not dark else "#ffffff"
            c["muted"] = "#3d4941" if not dark else "#e5eee7"
            c["border"] = "#829187" if not dark else "#8b9b8f"
        return f"""
        QWidget#v040Root, QWidget#v040Main, QWidget#v040ContentHost {{
            background: {c['window']}; color: {c['text']};
            font-family: 'Inter', 'Segoe UI', sans-serif; font-size: 9pt;
        }}
        QFrame#v040Sidebar {{ background: {c['sidebar']}; border-right: 1px solid {c['border']}; }}
        QLabel#v040Brand {{ color: {c['primary']}; font-size: 36pt; font-weight: 750; letter-spacing: -2px; }}
        QLabel#v040Brand span {{ color: #80a98a; }}
        QLabel#v040BrandSub {{ color: {c['muted']}; font-size: 7pt; font-weight: 600; letter-spacing: 1.7px; }}
        QLabel#v040SidebarSection {{ color: {c['muted']}; font-size: 7pt; font-weight: 650; letter-spacing: 1.2px; padding: 15px 14px 12px; }}
        QPushButton#v040NavButton {{ color: {c['muted']}; background: transparent; border: 0; border-radius: 6px; text-align: left; padding: 10px 13px; font-size: 9pt; }}
        QPushButton#v040NavButton:hover {{ background: {c['accent']}; color: {c['text']}; }}
        QPushButton#v040NavButton:checked {{ background: {c['accent']}; color: {c['primary']}; font-weight: 650; }}
        QFrame#v040LocalCard {{ background: {c['surface']}; border: 1px solid {c['border']}; border-radius: 7px; }}
        QLabel#v040LocalTitle {{ color: {c['text']}; font-weight: 650; }}
        QLabel#v040LocalDetail, QLabel#v040Privacy, QLabel#v040SidebarFooter {{ color: {c['muted']}; font-size: 7pt; }}
        QLabel#v040Privacy {{ padding-top: 10px; }}
        QLabel#v040SidebarFooter {{ border-top: 1px solid {c['border']}; padding-top: 12px; }}
        QFrame#v040Topbar, QFrame#v040Footer {{ background: {c['surface']}; border-bottom: 1px solid {c['border']}; }}
        QFrame#v040Footer {{ border-top: 1px solid {c['border']}; border-bottom: 0; }}
        QLabel#v040TopbarTitle {{ color: {c['text']}; font-size: 9pt; font-weight: 550; }}
        QLabel#v040TopbarStatus {{ color: {c['muted']}; font-size: 8pt; }}
        QLabel#v040FooterText, QLabel#v040Muted {{ color: {c['muted']}; font-size: 7pt; }}
        QLabel#v040Body {{ color: {c['text']}; font-weight: 550; }}
        QLabel#v040PageHeading {{ color: {c['text']}; font-size: 22pt; font-weight: 650; }}
        QPushButton#v040IconButton {{ color: {c['muted']}; background: transparent; border: 1px solid transparent; border-radius: 5px; min-width: 32px; min-height: 30px; }}
        QPushButton#v040IconButton:hover {{ background: {c['surface_alt']}; border-color: {c['border']}; }}
        QPushButton#v040Secondary {{ color: {c['text']}; background: {c['surface']}; border: 1px solid {c['border']}; border-radius: 6px; padding: 8px 12px; }}
        QPushButton#v040Secondary:hover {{ background: {c['surface_alt']}; }}
        QFrame#panel, QFrame#metricCard, QFrame#indicatorCard {{ background: {c['surface']}; border: 1px solid {c['border']}; border-radius: 8px; }}
        QLabel#panelTitle {{ color: {c['text']}; font-size: 10pt; font-weight: 650; }}
        QLabel#muted, QLabel#mutedSmall, QLabel#sectionIntro {{ color: {c['muted']}; }}
        QLabel#summaryCount {{ color: {c['primary']}; font-size: 11pt; font-weight: 750; }}
        QLabel#indicatorValue {{ color: {c['text']}; font-size: 13pt; font-weight: 750; }}
        QPushButton#primaryAction {{ background: {c['primary']}; color: #ffffff; border: 0; border-radius: 6px; padding: 9px 14px; font-weight: 650; }}
        QPushButton#primaryAction:hover {{ background: #2d5d45; }}
        QPushButton#secondaryAction, QPushButton#themeToggle {{ background: {c['surface']}; color: {c['text']}; border: 1px solid {c['border']}; border-radius: 6px; padding: 7px 11px; }}
        QLineEdit, QComboBox {{ background: {c['input']}; color: {c['text']}; border: 1px solid {c['border']}; border-radius: 6px; padding: 8px 10px; min-height: 20px; }}
        QLineEdit:focus, QComboBox:focus {{ border: 1px solid {c['primary']}; }}
        QTableWidget {{ background: {c['surface']}; alternate-background-color: {c['surface_alt']}; color: {c['text']}; border: 1px solid {c['border']}; gridline-color: {c['border']}; selection-background-color: {c['selection']}; selection-color: {c['text']}; }}
        QHeaderView::section {{ background: {c['header']}; color: {c['muted']}; border: 0; border-bottom: 1px solid {c['border']}; padding: 9px 10px; font-weight: 550; }}
        QMenu {{ background: {c['surface']}; color: {c['text']}; border: 1px solid {c['border']}; }}
        QMenu::item:selected {{ background: {c['selection']}; }}
        QLabel#v040Eyebrow {{ color: {c['muted']}; font-size: 7pt; font-weight: 650; letter-spacing: 1.5px; }}
        QLabel#v040SectionTitle {{ color: {c['text']}; font-size: 11pt; font-weight: 650; }}
        QLabel#v040MetricCaption {{ color: {c['muted']}; font-size: 7pt; font-weight: 550; letter-spacing: .4px; }}
        QLabel#v040MetricValue {{ color: {c['text']}; font-size: 21pt; font-weight: 600; }}
        QFrame#v040CatalogStats, QFrame#v040CatalogPanel {{ background: {c['surface']}; border: 1px solid {c['border']}; border-radius: 8px; }}
        QPushButton#v040CollectionCard {{ background: {c['surface']}; color: {c['text']}; border: 1px solid {c['border']}; border-radius: 7px; text-align: left; padding: 10px; font-weight: 550; }}
        QPushButton#v040CollectionCard:hover {{ background: {c['surface_alt']}; border-color: {c['primary']}; }}
        QPushButton#v040TextButton {{ background: transparent; color: {c['primary']}; border: 0; padding: 5px; }}
        QTableWidget#v040CatalogTable {{ background: {c['surface']}; alternate-background-color: {c['surface_alt']}; color: {c['text']}; border: 0; gridline-color: {c['border']}; selection-background-color: {c['selection']}; }}
        QTableWidget#v040CatalogTable::item {{ padding: 9px 7px; border-bottom: 1px solid {c['border']}; }}
        """
    
    def _v040_sync_navigation(self):
        current = self.stack.currentWidget()
        name = next((key for key, value in self.pages.items() if value is current), "Análise de engenharia")
        if hasattr(self, "_v040_title"):
            self._v040_title.setText(name)
        for title, button in getattr(self, "v040_nav_buttons", {}).items():
            button.setChecked(title == name)

    def navigate(self, name: str):
        super().navigate(name)
        self._v040_sync_navigation()

    def _v040_toggle_sidebar(self):
        order = ("expanded", "compact", "hidden")
        current = getattr(self, "_v040_sidebar_mode", "expanded")
        self._v040_sidebar_mode = order[(order.index(current) + 1) % len(order)]
        self.settings.setValue("appearance/sidebar", self._v040_sidebar_mode)
        if hasattr(self, "v040_sidebar_combo"):
            self.v040_sidebar_combo.blockSignals(True)
            self.v040_sidebar_combo.setCurrentIndex(
                max(0, self.v040_sidebar_combo.findData(self._v040_sidebar_mode))
            )
            self.v040_sidebar_combo.blockSignals(False)
        self._v040_apply_sidebar_mode()

    def _v040_change_sidebar(self):
        self._v040_sidebar_mode = self.v040_sidebar_combo.currentData()
        self.settings.setValue("appearance/sidebar", self._v040_sidebar_mode)
        self._v040_apply_sidebar_mode()

    def _v040_apply_sidebar_mode(self):
        mode = getattr(self, "_v040_sidebar_mode", "expanded")
        self.v040_sidebar.setFixedWidth({"expanded": 226, "compact": 72, "hidden": 0}[mode])
        compact = mode != "expanded"
        hidden_labels = {
            "v040BrandSub", "v040SidebarSection", "v040LocalTitle",
            "v040LocalDetail", "v040Privacy", "v040SidebarFooter",
        }
        for widget in self.v040_sidebar.findChildren(QLabel):
            if widget.objectName() in hidden_labels:
                widget.setVisible(not compact)
        self.v040_local_card.setVisible(not compact)
        for title, button in self.v040_nav_buttons.items():
            symbol = next(symbol for label, symbol in V040_NAVIGATION if label == title)
            button.setText(symbol if compact else f"{symbol}    {title}")
            button.setToolTip(title if compact else "")
        self.v040_menu_button.setText("☰" if mode == "hidden" else "☷" if compact else "☰")

    def _v040_change_density(self):
        self._v040_density = self.v040_density_combo.currentData()
        self.settings.setValue("appearance/density", self._v040_density)
        self._v040_apply_density()

    def _v040_apply_density(self):
        compact = getattr(self, "_v040_density", "comfortable") == "compact"
        for table in self.findChildren(QTableWidget):
            table.verticalHeader().setDefaultSectionSize(23 if compact else 30)
        for button in self.findChildren(QPushButton):
            if button.objectName() == "v040NavButton":
                button.setMinimumHeight(34 if compact else 40)

    def _v040_change_contrast(self, enabled):
        self._v040_high_contrast = bool(enabled)
        self.settings.setValue("appearance/high_contrast", self._v040_high_contrast)
        self.setStyleSheet(self._v040_stylesheet())

    def _v040_install_shortcuts(self):
        self._v040_shortcut_sidebar = QShortcut(QKeySequence("Ctrl+B"), self)
        self._v040_shortcut_sidebar.activated.connect(self._v040_toggle_sidebar)
        self._v040_shortcut_search = QShortcut(QKeySequence("Ctrl+K"), self)
        self._v040_shortcut_search.activated.connect(
            lambda: self.analysis_search.setFocus()
            if hasattr(self, "analysis_search") else None
        )
        self._v040_shortcut_help = QShortcut(QKeySequence("?"), self)
        self._v040_shortcut_help.activated.connect(self._v040_about)

    def _v040_change_theme(self):
        self.theme = self.v040_theme_combo.currentData()
        self.settings.setValue("appearance/cio_v040_theme", self.theme)
        self.setStyleSheet(self._v040_stylesheet())
        self._update_theme_control()

    def toggle_theme(self):
        self.theme = "dark" if self.theme == "light" else "light"
        self.settings.setValue("appearance/cio_v040_theme", self.theme)
        self.setStyleSheet(self._v040_stylesheet())
        if hasattr(self, "v040_theme_combo"):
            self.v040_theme_combo.setCurrentIndex(max(0, self.v040_theme_combo.findData(self.theme)))
        self._update_theme_control()

    def _update_theme_control(self):
        if hasattr(self, "v040_theme_button"):
            self.v040_theme_button.setText("☀" if self.theme == "dark" else "☾")

    def _v040_about(self):
        QMessageBox.information(
            self, "Sobre o CIO",
            f"CIO — Catálogo de Informações de Obras\nVersão {APP_VERSION}\n"
            "Aplicação desktop local · EGT Engenharia",
        )

    def refresh_pages(self):
        super().refresh_pages()
        if hasattr(self, "v040_sidebar"):
            self._v040_apply_density()

    def _analysis_page(self):
        page = super()._analysis_page()
        outer = page.layout()
        self.analysis_workspace = self.analysis_workspace
        workspace = self.analysis_workspace.layout()
        workspace.removeWidget(self.analysis_results_panel)

        # Summary cards remain visible and are placed before the result grid, as in 0.4.0.
        outer.removeWidget(self.analysis_summary_panel)
        workspace.addWidget(self.analysis_summary_panel)
        workspace.addWidget(self.analysis_results_panel, 1)
        self.analysis_summary_panel.setVisible(True)
        self.analysis_filters_panel.setFixedHeight(264)
        self.analysis_filters_panel.body.setContentsMargins(10, 6, 10, 6)
        self.analysis_filters_panel.body.setSpacing(4)
        filter_grid = self.analysis_filters_panel.body.itemAt(2).layout()
        filter_grid.setVerticalSpacing(4)
        for index, (field, minimum, maximum) in enumerate(self.analysis_filter_rows):
            field.setMinimumHeight(26)
            minimum.setMinimumHeight(26)
            maximum.setMinimumHeight(26)
            filter_grid.setRowMinimumHeight(index, 27)
        self.analysis_search.setMinimumHeight(27)
        self.analysis_table.setMinimumHeight(80)

        # Add a dynamic overview row and a full statistics action above the fixed indicators.
        overview = QFrame()
        overview.setObjectName("metricCard")
        overview_layout = QHBoxLayout(overview)
        overview_layout.setContentsMargins(12, 8, 12, 8)
        overview_layout.setSpacing(18)
        self.analysis_kpi_labels = {}
        for key, caption in (
            ("records", "REGISTROS ENCONTRADOS"),
            ("volume", "VOLUME TOTAL"),
            ("area", "MÉDIA DE ÁREA"),
        ):
            group = QVBoxLayout()
            label = QLabel(caption)
            label.setObjectName("mutedSmall")
            value = QLabel("—")
            value.setObjectName("metricValue")
            group.addWidget(label)
            group.addWidget(value)
            overview_layout.addLayout(group, 1)
            self.analysis_kpi_labels[key] = value
        stats_button = QPushButton("Ver estatísticas  ↗")
        stats_button.setObjectName("secondaryAction")
        stats_button.clicked.connect(self._v040_show_statistics)
        overview_layout.addWidget(stats_button)
        workspace.insertWidget(1, overview)
        self.analysis_kpi_panel = overview

        # Table actions are contextual to the current dataset.
        toolbar = self.analysis_results_panel.body.itemAt(1).layout()
        self.analysis_columns_button = QPushButton("Colunas  ▾")
        self.analysis_columns_button.setObjectName("secondaryAction")
        self.analysis_columns_menu = QMenu(self.analysis_columns_button)
        self.analysis_columns_button.setMenu(self.analysis_columns_menu)
        toolbar.insertWidget(1, self.analysis_columns_button)
        self.analysis_table.cellDoubleClicked.connect(self._v040_show_record)
        self.analysis_table.setSortingEnabled(True)
        self._apply_analysis_filters()
        return page

    def _build_analysis_indicator_cards(self, columns=None):
        super()._build_analysis_indicator_cards(columns)
        grid = getattr(self, "analysis_metric_grid", None)
        if grid is None:
            return
        cards = []
        while grid.count():
            item = grid.takeAt(0)
            widget = item.widget()
            if widget is not None:
                widget.setMinimumHeight(66)
                cards.append(widget)
        for index, card in enumerate(cards):
            grid.addWidget(card, 0, index)
        for column in range(max(1, len(cards))):
            grid.setColumnStretch(column, 1)

    def _apply_analysis_filters(self, *_):
        if hasattr(self, "analysis_table"):
            self.analysis_table.setSortingEnabled(False)
        super()._apply_analysis_filters(*_)
        if hasattr(self, "analysis_table"):
            for row, record in enumerate(getattr(self, "analysis_filtered_records", [])):
                item = self.analysis_table.item(row, 0)
                if item is not None:
                    item.setData(Qt.ItemDataRole.UserRole, record.get("id"))
            self.analysis_table.setSortingEnabled(True)
        if not hasattr(self, "analysis_kpi_labels"):
            return
        records = getattr(self, "analysis_filtered_records", [])
        self.analysis_kpi_labels["records"].setText(f"{len(records):,}".replace(",", "."))
        columns = getattr(self, "analysis_columns", [])
        values = [column["name"] for column in columns]
        volume_field = next((name for name in values if "volume" in name.casefold()), None)
        if volume_field is None:
            volume_field = next((name for name in values if "m3" in name.casefold() or "m³" in name.casefold()), None)
        area_field = next((name for name in values if "area" in name.casefold()), None)
        if area_field is None:
            area_field = next((name for name in values if "m2" in name.casefold() or "m²" in name.casefold()), None)
        volume_values = [parse_analysis_number((r.get("values") or {}).get(volume_field)) for r in records] if volume_field else []
        area_values = [parse_analysis_number((r.get("values") or {}).get(area_field)) for r in records] if area_field else []
        volume_values = [v for v in volume_values if v is not None]
        area_values = [v for v in area_values if v is not None]
        self.analysis_kpi_labels["volume"].setText(self._v040_format_number(sum(volume_values)) if volume_values else "—")
        self.analysis_kpi_labels["area"].setText(self._v040_format_number(sum(area_values) / len(area_values)) if area_values else "—")
        self._v040_refresh_column_menu()

    @staticmethod
    def _v040_format_number(value):
        return f"{value:,.2f}".replace(",", "_").replace(".", ",").replace("_", ".")

    def _v040_refresh_column_menu(self):
        if not hasattr(self, "analysis_columns_menu"):
            return
        self.analysis_columns_menu.clear()
        for index, column in enumerate(getattr(self, "analysis_columns", [])):
            name = column["name"]
            action = QAction(name, self.analysis_columns_menu)
            action.setCheckable(True)
            action.setChecked(not self.analysis_table.isColumnHidden(index))
            action.toggled.connect(lambda visible, col=index: self.analysis_table.setColumnHidden(col, not visible))
            self.analysis_columns_menu.addAction(action)

    def _v040_show_statistics(self):
        records = getattr(self, "analysis_filtered_records", [])
        columns = getattr(self, "analysis_columns", [])
        dialog = QDialog(self)
        dialog.setWindowTitle("Estatísticas da análise")
        dialog.resize(850, 520)
        layout = QVBoxLayout(dialog)
        title = QLabel("Estatísticas da análise")
        title.setObjectName("sectionHeading")
        note = QLabel(f"{len(records)} registros · mesmos critérios da grade e dos relatórios")
        note.setObjectName("muted")
        layout.addWidget(title)
        layout.addWidget(note)
        table = QTableWidget(0, 6)
        table.setHorizontalHeaderLabels(["Grandeza técnica", "Válidos", "Mínimo", "Máximo", "Média", "Total"])
        table.horizontalHeader().setSectionResizeMode(QHeaderView.ResizeMode.Stretch)
        table.verticalHeader().setVisible(False)
        numeric_fields = []
        for column in columns:
            name = column["name"]
            if column.get("data_type") in ("integer", "decimal") or any(
                parse_analysis_number((record.get("values") or {}).get(name)) is not None for record in records
            ):
                numeric_fields.append(name)
        for name in numeric_fields:
            values = [parse_analysis_number((record.get("values") or {}).get(name)) for record in records]
            valid = [value for value in values if value is not None]
            if not valid:
                continue
            row = table.rowCount()
            table.insertRow(row)
            summary = [name, str(len(valid)), self._v040_format_number(min(valid)),
                       self._v040_format_number(max(valid)),
                       self._v040_format_number(sum(valid) / len(valid)),
                       self._v040_format_number(sum(valid))]
            for col, value in enumerate(summary):
                table.setItem(row, col, QTableWidgetItem(value))
        layout.addWidget(table, 1)
        buttons = QDialogButtonBox(QDialogButtonBox.StandardButton.Close)
        buttons.rejected.connect(dialog.reject)
        buttons.accepted.connect(dialog.accept)
        layout.addWidget(buttons)
        dialog.exec()

    def _reports_page(self):
        page = super()._reports_page()
        layout = page.layout()
        preview = Panel(
            "PRÉVIA DO RELATÓRIO",
            "Amostra dos registros efetivamente incluídos no recorte atual.",
        )
        self.report_preview_label = QLabel("Nenhum registro no recorte.")
        self.report_preview_label.setObjectName("mutedSmall")
        preview.body.addWidget(self.report_preview_label)
        self.report_preview_table = QTableWidget(0, 0)
        self.report_preview_table.setEditTriggers(QAbstractItemView.EditTrigger.NoEditTriggers)
        self.report_preview_table.setAlternatingRowColors(True)
        self.report_preview_table.verticalHeader().setVisible(False)
        self.report_preview_table.horizontalHeader().setSectionResizeMode(
            QHeaderView.ResizeMode.ResizeToContents
        )
        self.report_preview_table.setMaximumHeight(220)
        preview.body.addWidget(self.report_preview_table)
        layout.insertWidget(max(0, layout.count() - 1), preview)
        self._v040_refresh_report_preview()
        return page

    def _refresh_report_fields(self):
        super()._refresh_report_fields()
        self._v040_refresh_report_preview()

    def _v040_refresh_report_preview(self):
        if not hasattr(self, "report_preview_table"):
            return
        records = getattr(self, "analysis_filtered_records", [])
        columns = getattr(self, "analysis_columns", [])
        headers = [column["name"] for column in columns] + ["Tipo de obra"]
        self.report_preview_label.setText(
            f"{len(records)} registro(s) no recorte · exibindo até 8 linhas."
        )
        table = self.report_preview_table
        table.clear()
        table.setColumnCount(len(headers))
        table.setHorizontalHeaderLabels(headers)
        table.setRowCount(min(8, len(records)))
        for row, record in enumerate(records[:8]):
            values = record.get("values") or {}
            for col, name in enumerate(headers[:-1]):
                value = values.get(name)
                table.setItem(row, col, QTableWidgetItem("—" if value is None else str(value)))
            work_type = getattr(self, "analysis_work_types", {}).get(record.get("id"))
            table.setItem(
                row, len(headers) - 1,
                QTableWidgetItem(work_type or "Não classificada"),
            )

    def _v040_show_record(self, row, _column):
        record = getattr(self, "analysis_filtered_records", [])
        if row < 0 or row >= len(record):
            return
        values = record[row].get("values") or {}
        details = "\n".join(f"{key}: {value if value is not None else '—'}" for key, value in values.items())
        work_type = getattr(self, "analysis_work_types", {}).get(record[row]["id"])
        if work_type:
            details += f"\nTipo de obra: {work_type}"
        QMessageBox.information(self, "Detalhes do registro", details or "Registro sem campos.")
