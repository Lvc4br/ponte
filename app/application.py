from __future__ import annotations

import os
import sys
from pathlib import Path

from app.diagnostics.runtime import DIAG_EVENT_APP_START, DiagnosticsRuntime


def _run_diagnostics_self_test(storage_directory: str) -> int:
    diagnostics = DiagnosticsRuntime(storage_directory=Path(storage_directory))
    if not diagnostics.start():
        return 10
    if not diagnostics.emit_lifecycle(DIAG_EVENT_APP_START):
        diagnostics.close()
        return 11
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

    if "--webview-smoke-test" in sys.argv:
        os.environ["CIO_WEBVIEW_SMOKE_TEST"] = "1"
        from app.ui.lovable_webview import CIO40WebWindow
        window = CIO40WebWindow()
        window.window.events.loaded += lambda *_: window.window.destroy()
        return window.show()

    from app.ui.lovable_webview import CIO40WebWindow

    diagnostics = DiagnosticsRuntime()
    if diagnostics.start():
        diagnostics.emit_lifecycle(DIAG_EVENT_APP_START)

    try:
        window = CIO40WebWindow()
        return window.show()
    except Exception as exc:
        # Keep startup failures visible without making diagnostics a dependency.
        import ctypes
        import os
        import sys

        message = f"Não foi possível iniciar o CIO: {exc}"
        if os.environ.get("CIO_WEBVIEW_SMOKE_TEST"):
            print(message, file=sys.stderr)
        elif os.name == "nt":
            try:
                ctypes.windll.user32.MessageBoxW(0, message, "CIO 0.4.0", 0x10)
            except Exception:
                print(message, file=sys.stderr)
        else:
            print(message, file=sys.stderr)
        return 1
    finally:
        diagnostics.close()
