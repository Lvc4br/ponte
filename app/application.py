from __future__ import annotations

import ctypes
import os
import sys


def main() -> int:
    try:
        smoke_test = "--webview-smoke-test" in sys.argv
        if smoke_test:
            os.environ["CIO_WEBVIEW_SMOKE_TEST"] = "1"
        from app.ui.lovable_webview import CIO40WebWindow

        window = CIO40WebWindow()
        if smoke_test:
            window.window.events.loaded += lambda *_: window.window.destroy()
        return window.show()
    except Exception as exc:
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
