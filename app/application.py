import sys

from PySide6.QtWidgets import QApplication

from app.ui.ponte_shell import PonteMainWindow


def main() -> int:
    app = QApplication(sys.argv)
    app.setApplicationName("Cadastro Índice Obras")
    app.setOrganizationName("Cadastro Índice Obras")
    window = PonteMainWindow()
    window.show()
    return app.exec()
