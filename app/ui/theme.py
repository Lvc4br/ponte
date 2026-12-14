"""Shared visual foundation for the CIO desktop interface."""

LIGHT = {
    "window": "#f4f7fb",
    "surface": "#ffffff",
    "surface_alt": "#f8fafc",
    "sidebar": "#14283f",
    "sidebar_hover": "#203a56",
    "text": "#1e293b",
    "muted": "#64748b",
    "border": "#dce4ec",
    "primary": "#1769aa",
    "primary_hover": "#12588f",
    "selection": "#dcecf8",
    "header": "#edf2f7",
    "input": "#ffffff",
}

DARK = {
    "window": "#111827",
    "surface": "#1f2937",
    "surface_alt": "#273548",
    "sidebar": "#0b1422",
    "sidebar_hover": "#1d3048",
    "text": "#e5edf6",
    "muted": "#a5b4c5",
    "border": "#3a4a5e",
    "primary": "#287db5",
    "primary_hover": "#3694d2",
    "selection": "#294762",
    "header": "#263548",
    "input": "#182333",
}


def build_stylesheet(theme: str = "light") -> str:
    """Return the shared Qt stylesheet for the selected appearance."""
    c = DARK if theme == "dark" else LIGHT
    return f"""
    QWidget#root, QWidget#content {{
        background: {c['window']}; color: {c['text']};
        font-family: 'Segoe UI'; font-size: 10pt;
    }}
    QFrame#sidebar {{ background: {c['sidebar']}; }}
    QLabel#brand {{ color: #ffffff; font-size: 25px; font-weight: 800; letter-spacing: 1px; }}
    QLabel#tagline {{ color: #9fb1c4; font-size: 8pt; }}
    QFrame#sideLine {{ color: #33485e; background: #33485e; max-height: 1px; }}
    QPushButton#navButton {{
        text-align: left; color: #c6d2df; background: transparent;
        border: 0; border-radius: 7px; padding: 11px 10px; font-size: 9pt;
    }}
    QPushButton#navButton:hover {{ background: {c['sidebar_hover']}; color: #ffffff; }}
    QPushButton#navButton:checked {{ background: {c['sidebar_hover']}; color: #ffffff; font-weight: 700; }}
    QLabel#workspaceNote {{ color: #91a5ba; font-size: 8pt; border-top: 1px solid #33485e; padding-top: 14px; }}
    QLabel#breadcrumb, QLabel#muted, QLabel#orgLabel, QLabel#mutedSmall {{ color: {c['muted']}; }}
    QLabel#orgLabel {{ font-size: 9pt; }}
    QLabel#pageTitle {{ color: {c['text']}; font-size: 17pt; font-weight: 700; }}
    QLabel#sectionIntro {{ color: {c['muted']}; font-size: 10pt; }}
    QLabel#metricValue {{ color: {c['text']}; font-size: 24px; font-weight: 750; padding: 3px 0; }}
    QLabel#mutedSmall {{ font-size: 8pt; }}
    QFrame#panel, QFrame#metricCard {{
        background: {c['surface']}; border: 1px solid {c['border']}; border-radius: 9px;
    }}
    QLabel#panelTitle {{ color: {c['text']}; font-size: 11pt; font-weight: 700; }}
    QLabel#sectionHeading {{ color: {c['text']}; font-size: 14pt; font-weight: 700; }}
    QLabel#sectionHeadingLarge {{ color: {c['text']}; font-size: 16pt; font-weight: 700; }}
    QLabel#bodyLabel, QLabel#cardTitle, QLabel#dropTitle, QLabel#stepTitle {{ color: {c['text']}; }}
    QLabel#cardTitle, QLabel#stepTitle {{ font-weight: 700; }}
    QLabel#dropTitle {{ font-size: 12pt; font-weight: 700; }}
    QLabel#stepNumber {{
        background: {c['selection']}; color: {c['primary']}; border-radius: 17px;
        font-size: 9pt; font-weight: 700;
    }}
    QLabel#methodNote {{
        background: {c['surface_alt']}; color: {c['muted']}; padding: 10px 12px; border-radius: 6px;
    }}
    QLabel#infoNote {{
        background: {c['surface_alt']}; color: {c['muted']}; padding: 14px; border-radius: 6px;
    }}
    QFrame#softCard, QFrame#tableManagerPanel, QFrame#importDropArea, QFrame#indicatorCard {{
        background: {c['surface']}; border: 1px solid {c['border']}; border-radius: 8px;
    }}
    QFrame#importDropArea {{ border: 1px dashed {c['primary']}; }}
    QFrame#subtleSeparator {{ background: {c['border']}; border: 0; }}
    QPushButton#dangerAction {{
        color: #c45a5a; background: {c['surface']}; border: 1px solid #b96a6a;
        border-radius: 6px; padding: 7px 12px;
    }}
    QPushButton#dangerAction:hover {{ background: {c['surface_alt']}; }}
    QLabel#catalogTitle {{ color: {c['text']}; font-size: 15pt; font-weight: 700; }}
    QLabel#sectionHeading {{ color: {c['text']}; font-size: 14pt; font-weight: 700; }}
    QLabel#summaryCount {{ color: {c['primary']}; font-size: 12pt; font-weight: 750; }}
    QLabel#indicatorValue {{ color: {c['text']}; font-size: 13pt; font-weight: 750; }}
    QLabel#methodNote {{ background: {c['surface_alt']}; color: {c['muted']}; padding: 9px 12px; border-radius: 6px; }}
    QPushButton#primaryAction {{
        background: {c['primary']}; color: #ffffff; border: 0; border-radius: 7px;
        padding: 9px 14px; font-weight: 650;
    }}
    QPushButton#primaryAction:hover {{ background: {c['primary_hover']}; }}
    QPushButton#secondaryAction, QPushButton#themeToggle {{
        background: {c['surface']}; color: {c['text']}; border: 1px solid {c['border']};
        border-radius: 7px; padding: 8px 12px;
    }}
    QPushButton#secondaryAction:hover, QPushButton#themeToggle:hover {{ background: {c['surface_alt']}; }}
    QLineEdit, QComboBox {{
        background: {c['input']}; color: {c['text']}; border: 1px solid {c['border']};
        border-radius: 6px; padding: 7px 9px; min-height: 20px;
    }}
    QLineEdit:focus, QComboBox:focus {{ border: 1px solid {c['primary']}; }}
    QListWidget, QTableWidget {{
        background: {c['surface']}; alternate-background-color: {c['surface_alt']};
        color: {c['text']}; border: 1px solid {c['border']};
        gridline-color: {c['border']}; selection-background-color: {c['selection']};
        selection-color: {c['text']};
    }}
    QHeaderView::section {{
        background: {c['header']}; color: {c['text']}; border: 0;
        border-bottom: 1px solid {c['border']}; padding: 9px 7px; font-weight: 700;
    }}
    QScrollArea {{ border: 0; background: transparent; }}
    QMenu {{ background: {c['surface']}; color: {c['text']}; border: 1px solid {c['border']}; }}
    QMenu::item:selected {{ background: {c['selection']}; }}
    QMessageBox, QDialog {{ background: {c['surface']}; color: {c['text']}; }}
    """
