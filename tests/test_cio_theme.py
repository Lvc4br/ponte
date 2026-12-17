from app.ui.theme import DARK, LIGHT, build_stylesheet


def _relative_luminance(hex_color):
    values = [int(hex_color[index:index + 2], 16) / 255 for index in (1, 3, 5)]
    linear = [
        value / 12.92 if value <= 0.04045 else ((value + 0.055) / 1.055) ** 2.4
        for value in values
    ]
    return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2]


def _contrast_ratio(foreground, background):
    lighter, darker = sorted(
        (_relative_luminance(foreground), _relative_luminance(background)),
        reverse=True,
    )
    return (lighter + 0.05) / (darker + 0.05)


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


def test_egt_palette_is_used_in_both_themes():
    for color in ("#1274B7", "#FFFFFF", "#1E2029", "#4B9ED4", "#35C9E0", "#155278"):
        assert color in LIGHT.values() or color in DARK.values()


def test_text_and_primary_actions_meet_wcag_aa_contrast():
    assert _contrast_ratio(LIGHT["text"], LIGHT["surface"]) >= 4.5
    assert _contrast_ratio(LIGHT["muted"], LIGHT["surface"]) >= 4.5
    assert _contrast_ratio(LIGHT["primary_text"], LIGHT["primary"]) >= 4.5

    assert _contrast_ratio(DARK["text"], DARK["surface"]) >= 4.5
    assert _contrast_ratio(DARK["muted"], DARK["surface"]) >= 4.5
    assert _contrast_ratio(DARK["primary_text"], DARK["primary"]) >= 4.5
    assert _contrast_ratio(DARK["primary_text"], DARK["primary_hover"]) >= 4.5


def test_unknown_theme_falls_back_to_light():
    assert build_stylesheet("unknown") == build_stylesheet("light")
