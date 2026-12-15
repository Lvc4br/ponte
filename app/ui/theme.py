"""Shared visual foundation for the CIO desktop interface.

Keep this stylesheet lightweight: native Qt widgets, named design tokens and no
external theme/runtime dependency.
"""

LIGHT = {
    "window": "#f4f7fb",
    "surface": "#ffffff",
    "surface_alt": "#f8fafc",
    "sidebar": "#14283f",
    "sidebar_hover": "#203a56",
    "text": "#1e293b",
    "muted": "#64748b",
    "placeholder": "#94a3b8",
    "border": "#dce4ec",
    "border_strong": "#c7d2df",
    "primary": "#1769aa",
    "primary_hover": "#12588f",
    "primary_pressed": "#0f4d7e",
    "selection": "#dcecf8",
    "selection_text": "#17324d",
    "header": "#edf2f7",
    "input": "#ffffff",
    "danger": "#b94b4b",
    "danger_hover": "#a83e3e",
    "success": "#247a52",
    "warning": "#9a650d",
    "scroll_track": "#eef2f6",
    "scroll_handle": "#c5d0dc",
}

DARK = {
    "window": "#111827",
    "surface": "#1f2937",
    "surface_alt": "#273548",
    "sidebar": "#0b1422",
    "sidebar_hover": "#1d3048",
    "text": "#e5edf6",
    "muted": "#a5b4c5",
    "placeholder": "#8293a7",
    "border": "#3a4a5e",
    "border_strong": "#506176",
    "primary": "#287db5",
    "primary_hover": "#3694d2",
    "primary_pressed": "#1d6b9f",
    "selection": "#294762",
    "selection_text": "#f1f6fb",
    "header": "#263548",
    "input": "#182333",
    "danger": "#e07878",
    "danger_hover": "#ee8989",
    "success": "#69bd91",
    "warning": "#e7b65f",
    "scroll_track": "#182333",
    "scroll_handle": "#46596f",
}


def build_stylesheet(theme: str = "light") -> str:
    """Return the shared Qt stylesheet for the selected appearance."""
    c = DARK if theme == "dark" else LIGHT
    return f"""
    QWidget#root, QWidget#content {{
        background: {c['window']};
        color: {c['text']};
        font-family: 'Segoe UI';
        font-size: 9pt;
    }}

    QFrame#sidebar {{
        background: {c['sidebar']};
        border: 0;
    }}
    QLabel#brand {{
        color: #ffffff;
        font-size: 24px;
        font-weight: 800;
        letter-spacing: 0.5px;
    }}
    QLabel#tagline {{
        color: #a9bacb;
        font-size: 8pt;
    }}
    QFrame#sideLine {{
        color: #33485e;
        background: #33485e;
        max-height: 1px;
        border: 0;
    }}
    QPushButton#navButton {{
        text-align: left;
        color: #c6d2df;
        background: transparent;
        border: 1px solid transparent;
        border-radius: 6px;
        padding: 9px 10px;
        min-height: 20px;
        font-size: 9pt;
    }}
    QPushButton#navButton:hover {{
        background: {c['sidebar_hover']};
        color: #ffffff;
    }}
    QPushButton#navButton:checked {{
        background: {c['sidebar_hover']};
        color: #ffffff;
        border-left: 3px solid {c['primary']};
        font-weight: 700;
    }}
    QPushButton#navButton:focus {{
        border: 1px solid #8dbce0;
    }}
    QLabel#workspaceNote {{
        color: #91a5ba;
        font-size: 8pt;
        border-top: 1px solid #33485e;
        padding-top: 10px;
    }}

    QLabel#breadcrumb, QLabel#muted, QLabel#orgLabel, QLabel#mutedSmall {{
        color: {c['muted']};
    }}
    QLabel#orgLabel {{
        font-size: 9pt;
        font-weight: 600;
    }}
    QLabel#pageTitle {{
        color: {c['text']};
        font-size: 18pt;
        font-weight: 700;
    }}
    QLabel#sectionIntro {{
        color: {c['muted']};
        font-size: 9pt;
    }}
    QLabel#metricValue {{
        color: {c['text']};
        font-size: 22px;
        font-weight: 750;
        padding: 2px 0;
    }}
    QLabel#mutedSmall {{
        font-size: 8pt;
    }}
    QLabel#panelTitle {{
        color: {c['text']};
        font-size: 10pt;
        font-weight: 700;
    }}
    QLabel#sectionHeading {{
        color: {c['text']};
        font-size: 13pt;
        font-weight: 700;
    }}
    QLabel#sectionHeadingLarge {{
        color: {c['text']};
        font-size: 16pt;
        font-weight: 700;
    }}
    QLabel#bodyLabel, QLabel#cardTitle, QLabel#dropTitle, QLabel#stepTitle {{
        color: {c['text']};
    }}
    QLabel#cardTitle, QLabel#stepTitle {{
        font-weight: 700;
    }}
    QLabel#dropTitle {{
        font-size: 11pt;
        font-weight: 700;
    }}
    QLabel#stepNumber {{
        background: {c['selection']};
        color: {c['primary']};
        border-radius: 16px;
        font-size: 9pt;
        font-weight: 700;
    }}
    QLabel#summaryCount {{
        color: {c['primary']};
        font-size: 11pt;
        font-weight: 750;
    }}
    QLabel#indicatorValue {{
        color: {c['text']};
        font-size: 12pt;
        font-weight: 750;
    }}

    QFrame#panel, QFrame#metricCard, QFrame#softCard,
    QFrame#tableManagerPanel, QFrame#importDropArea, QFrame#indicatorCard {{
        background: {c['surface']};
        border: 1px solid {c['border']};
        border-radius: 7px;
    }}
    QFrame#importDropArea {{
        border: 1px dashed {c['primary']};
    }}
    QFrame#importStepRow {{
        background: transparent;
        border: 0;
        border-bottom: 1px solid {c['border']};
    }}
    QFrame#subtleSeparator {{
        background: {c['border']};
        border: 0;
        max-height: 1px;
    }}
    QLabel#methodNote, QLabel#infoNote {{
        background: {c['surface_alt']};
        color: {c['muted']};
        border: 1px solid {c['border']};
        border-radius: 6px;
        padding: 9px 11px;
    }}
    QLabel#catalogTitle {{
        color: {c['text']};
        font-size: 14pt;
        font-weight: 700;
    }}

    QPushButton#primaryAction {{
        background: {c['primary']};
        color: #ffffff;
        border: 1px solid {c['primary']};
        border-radius: 6px;
        padding: 7px 12px;
        min-height: 18px;
        font-weight: 650;
    }}
    QPushButton#primaryAction:hover {{
        background: {c['primary_hover']};
        border-color: {c['primary_hover']};
    }}
    QPushButton#primaryAction:pressed {{
        background: {c['primary_pressed']};
    }}
    QPushButton#secondaryAction, QPushButton#themeToggle {{
        background: {c['surface']};
        color: {c['text']};
        border: 1px solid {c['border_strong']};
        border-radius: 6px;
        padding: 7px 11px;
        min-height: 18px;
    }}
    QPushButton#secondaryAction:hover, QPushButton#themeToggle:hover {{
        background: {c['surface_alt']};
        border-color: {c['primary']};
    }}
    QPushButton#dangerAction {{
        color: {c['danger']};
        background: {c['surface']};
        border: 1px solid {c['danger']};
        border-radius: 6px;
        padding: 7px 11px;
    }}
    QPushButton#dangerAction:hover {{
        color: #ffffff;
        background: {c['danger_hover']};
        border-color: {c['danger_hover']};
    }}
    QPushButton:disabled, QLineEdit:disabled, QComboBox:disabled {{
        color: {c['muted']};
        background: {c['surface_alt']};
        border-color: {c['border']};
    }}
    QPushButton:focus, QToolButton:focus {{
        border: 1px solid {c['primary']};
    }}

    QLineEdit, QComboBox {{
        background: {c['input']};
        color: {c['text']};
        border: 1px solid {c['border_strong']};
        border-radius: 5px;
        padding: 5px 8px;
        min-height: 19px;
        selection-background-color: {c['selection']};
        selection-color: {c['selection_text']};
    }}
    QLineEdit:focus, QComboBox:focus {{
        border: 1px solid {c['primary']};
    }}
    QComboBox::drop-down {{
        border: 0;
        width: 22px;
    }}
    QComboBox QAbstractItemView {{
        background: {c['surface']};
        color: {c['text']};
        border: 1px solid {c['border']};
        selection-background-color: {c['selection']};
        selection-color: {c['selection_text']};
        outline: 0;
    }}

    QListWidget, QTableWidget {{
        background: {c['surface']};
        alternate-background-color: {c['surface_alt']};
        color: {c['text']};
        border: 1px solid {c['border']};
        border-radius: 5px;
        gridline-color: {c['border']};
        selection-background-color: {c['selection']};
        selection-color: {c['selection_text']};
        outline: 0;
    }}
    QTableWidget::item, QListWidget::item {{
        padding: 4px 6px;
        border: 0;
    }}
    QTableWidget::item:selected, QListWidget::item:selected {{
        background: {c['selection']};
        color: {c['selection_text']};
    }}
    QHeaderView::section {{
        background: {c['header']};
        color: {c['text']};
        border: 0;
        border-bottom: 1px solid {c['border_strong']};
        padding: 7px 7px;
        min-height: 20px;
        font-weight: 700;
    }}

    QScrollArea {{
        border: 0;
        background: transparent;
    }}
    QScrollBar:vertical {{
        background: {c['scroll_track']};
        width: 10px;
        margin: 2px;
        border-radius: 5px;
    }}
    QScrollBar::handle:vertical {{
        background: {c['scroll_handle']};
        min-height: 28px;
        border-radius: 5px;
    }}
    QScrollBar::handle:vertical:hover {{
        background: {c['muted']};
    }}
    QScrollBar:horizontal {{
        background: {c['scroll_track']};
        height: 10px;
        margin: 2px;
        border-radius: 5px;
    }}
    QScrollBar::handle:horizontal {{
        background: {c['scroll_handle']};
        min-width: 28px;
        border-radius: 5px;
    }}
    QScrollBar::add-line, QScrollBar::sub-line,
    QScrollBar::add-page, QScrollBar::sub-page {{
        background: transparent;
        border: 0;
    }}

    QMenu, QMessageBox, QDialog {{
        background: {c['surface']};
        color: {c['text']};
    }}
    QMenu {{
        border: 1px solid {c['border']};
        padding: 4px;
    }}
    QMenu::item {{
        padding: 6px 24px 6px 10px;
        border-radius: 3px;
    }}
    QMenu::item:selected {{
        background: {c['selection']};
        color: {c['selection_text']};
    }}
    QToolTip {{
        background: {c['sidebar']};
        color: #ffffff;
        border: 1px solid {c['sidebar_hover']};
        padding: 5px 7px;
    }}
    """
