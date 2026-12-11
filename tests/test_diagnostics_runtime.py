from app.diagnostics.runtime import DiagnosticsRuntime


def test_diagnostics_is_optional_when_native_package_is_absent(monkeypatch, tmp_path):
    monkeypatch.setattr(DiagnosticsRuntime, "_candidate_paths", staticmethod(lambda: []))
    runtime = DiagnosticsRuntime(storage_directory=tmp_path / "diagnostics")

    assert runtime.start() is False
    assert runtime.available is False
    assert runtime.emit_lifecycle(1) is False
    runtime.close()  # Must be harmless when the native library is absent.


def test_diagnostics_rejects_non_lifecycle_event_codes(monkeypatch):
    monkeypatch.setattr(DiagnosticsRuntime, "_candidate_paths", staticmethod(lambda: []))
    runtime = DiagnosticsRuntime()

    assert runtime.emit_lifecycle(999) is False
