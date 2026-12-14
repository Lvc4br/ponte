from app.ui.theme import build_stylesheet


def test_light_theme_contains_shared_layout_tokens():
    stylesheet = build_stylesheet("light")

    assert "QFrame#sidebar" in stylesheet
    assert "QPushButton#primaryAction" in stylesheet
    assert "#f4f7fb" in stylesheet


def test_dark_theme_uses_dark_surfaces_and_light_text():
    stylesheet = build_stylesheet("dark")

    assert "#111827" in stylesheet
    assert "#1f2937" in stylesheet
    assert "#e5edf6" in stylesheet


def test_unknown_theme_falls_back_to_light():
    assert build_stylesheet("system") == build_stylesheet("light")
