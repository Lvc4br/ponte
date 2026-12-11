import sys

from PySide6.QtWidgets import QApplication

from app.diagnostics import DiagnosticsRuntime
from app.ui.ponte_shell import PonteMainWindow


def main() -> int:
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
