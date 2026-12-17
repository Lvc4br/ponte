from app.ui.theme import build_stylesheet


def test_light_theme_contains_shared_layout_tokens():
    stylesheet = build_stylesheet("light")

    assert "QFrame#sidebar" in stylesheet
    assert "QPushButton#primaryAction" in stylesheet
    assert "#F4F8FB" in stylesheet


def test_dark_theme_uses_dark_surfaces_and_light_text():
    stylesheet = build_stylesheet("dark")

    assert "#1E2029" in stylesheet
    assert "#272D38" in stylesheet
    assert "#FFFFFF" in stylesheet


def test_unknown_theme_falls_back_to_light():
    assert build_stylesheet("system") == build_stylesheet("light")
