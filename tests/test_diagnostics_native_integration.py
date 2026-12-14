from __future__ import annotations

import subprocess
from pathlib import Path

import pytest

from app.diagnostics.runtime import DiagnosticsRuntime


def test_native_runtime_persists_cio_lifecycle_events_when_sdk_is_packaged(tmp_path):
    repository_root = Path(__file__).resolve().parents[1]
    diagnostics_dir = repository_root / "vendor" / "diagnostics"
    dll = diagnostics_dir / "diagnostics_runtime.dll"
    inspector = diagnostics_dir / "diag_inspect.exe"

    if not dll.is_file() or not inspector.is_file():
        pytest.skip("Native Diagnostics SDK assets are not present in this test environment.")

    journal_dir = tmp_path / "diagnostics"
    runtime = DiagnosticsRuntime(storage_directory=journal_dir)

    assert runtime.start() is True
    assert runtime.available is True
    assert runtime.emit_lifecycle(1) is True
    runtime.close()

    journal = journal_dir / "events.bin"
    assert journal.is_file()
    assert journal.stat().st_size >= 2 * 72

    inspected = subprocess.run(
        [str(inspector), str(journal)],
        check=False,
        capture_output=True,
        text=True,
        timeout=10,
    )
    assert inspected.returncode == 0, inspected.stderr
    assert "event=1" in inspected.stdout
    assert "event=6" in inspected.stdout
    assert "Validated records: 2" in inspected.stdout
