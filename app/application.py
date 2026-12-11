from __future__ import annotations

import sys
from pathlib import Path

from PySide6.QtWidgets import QApplication

from app.diagnostics import DiagnosticsRuntime
from app.ui.ponte_shell import PonteMainWindow


def _run_diagnostics_self_test(storage_directory: str) -> int:
    """Headless smoke test used by CI to exercise the packaged native DLL."""
    diagnostics = DiagnosticsRuntime(storage_directory=Path(storage_directory))
    if not diagnostics.start():
        return 10
    if not diagnostics.emit_lifecycle(1):  # DIAG_EVENT_APP_START
        diagnostics.close()
        return 11

    # CI runs on shared hosted storage; allow a longer but still bounded
    # flush window before checking the durable journal.
    diagnostics.close(timeout_ms=5000)
    journal = Path(storage_directory) / "events.bin"
    if not journal.is_file() or journal.stat().st_size < 2 * 72:
        return 12
    return 0


def main() -> int:
    if len(sys.argv) >= 2 and sys.argv[1] == "--diagnostics-self-test":
        if len(sys.argv) != 3:
            return 2
        return _run_diagnostics_self_test(sys.argv[2])

    app = QApplication(sys.argv)
    app.setApplicationName("Cadastro Índice Obras")
    app.setOrganizationName("Cadastro Índice Obras")

    diagnostics = DiagnosticsRuntime()
    if diagnostics.start():
        diagnostics.emit_lifecycle(1)  # DIAG_EVENT_APP_START
    app.aboutToQuit.connect(diagnostics.close)

    window = PonteMainWindow()
    window.show()
    return app.exec()
