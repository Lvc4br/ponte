from __future__ import annotations

from app.diagnostics.runtime import DIAG_EVENT_APP_START, DiagnosticsRuntime
from app.ui.lovable_webview import CIO40WebWindow


def main() -> int:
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
        if os.name == "nt":
            try:
                ctypes.windll.user32.MessageBoxW(0, message, "CIO 0.4.0", 0x10)
            except Exception:
                print(message, file=sys.stderr)
        else:
            print(message, file=sys.stderr)
        return 1
    finally:
        diagnostics.close()
