from app.ui.theme import DARK, LIGHT, build_stylesheet


def test_light_and_dark_themes_expose_the_same_core_components():
    light = build_stylesheet("light")
    dark = build_stylesheet("dark")

    selectors = (
        "QWidget#root",
        "QFrame#sidebar",
        "QPushButton#navButton",
        "QPushButton#primaryAction",
        "QPushButton#secondaryAction",
        "QLineEdit",
        "QComboBox",
        "QTableWidget",
        "QHeaderView::section",
        "QScrollBar:vertical",
        "QMenu",
        "QToolTip",
    )
    for selector in selectors:
        assert selector in light
        assert selector in dark

    assert light != dark
    assert LIGHT["window"] in light
    assert DARK["window"] in dark


def test_theme_tokens_include_semantic_states():
    semantic_tokens = ("danger", "danger_hover", "success", "warning")
    for token in semantic_tokens:
        assert token in LIGHT
        assert token in DARK
        assert LIGHT[token] != DARK[token]


def test_unknown_theme_falls_back_to_light():
    assert build_stylesheet("unknown") == build_stylesheet("light")
