@echo off
setlocal EnableExtensions
cd /d "%~dp0.."

if defined PONTE_PYTHON (
    set "PYTHON_EXE=%PONTE_PYTHON%"
) else if exist ".venv\Scripts\python.exe" (
    set "PYTHON_EXE=%CD%\.venv\Scripts\python.exe"
) else (
    set "PYTHON_EXE=python"
)

"%PYTHON_EXE%" --version >nul 2>&1
if errorlevel 1 (
    echo ERRO: Python nao encontrado. Instale Python 3.11+ ou crie .venv.
    exit /b 1
)

set "OUTPUT_ROOT=dist"
set "BUILD_ROOT=build"

if defined PONTE_OUTPUT_ROOT (
    set "OUTPUT_ROOT=%PONTE_OUTPUT_ROOT%\dist"
    set "BUILD_ROOT=%PONTE_OUTPUT_ROOT%\build"
)

if exist "%OUTPUT_ROOT%\CIO.exe" (
    echo ERRO: "%OUTPUT_ROOT%\CIO.exe" ja existe.
    echo O arquivo existente sera preservado.
    echo Escolha outro PONTE_OUTPUT_ROOT para continuar.
    exit /b 1
)

if not exist "%OUTPUT_ROOT%" mkdir "%OUTPUT_ROOT%"
if not exist "%BUILD_ROOT%\spec" mkdir "%BUILD_ROOT%\spec"

set "DIAG_PYI_ARGS="
if exist "vendor\diagnostics\diagnostics_runtime.dll" (
    echo Diagnostics Runtime encontrado; incluindo no CIO.exe.
    set "DIAG_PYI_ARGS=--add-binary ""%CD%\vendor\diagnostics\diagnostics_runtime.dll;diagnostics"""
) else (
    echo Diagnostics Runtime ausente; CIO sera gerado sem o modulo nativo opcional.
)

echo.
echo [1/5] Compilando a interface React original do Lovable...
where node >nul 2>&1
if errorlevel 1 (
    echo ERRO: Node.js nao encontrado no PATH.
    exit /b 1
)
pushd desktop_ui\app
call npm install --no-audit --no-fund
if errorlevel 1 (
    popd
    echo ERRO: falha ao instalar dependencias da interface.
    exit /b 1
)
call npm run build
if errorlevel 1 (
    popd
    echo ERRO: falha ao compilar a interface React.
    exit /b 1
)
popd
if not exist "desktop_ui\app\dist\index.html" (
    echo ERRO: a interface React nao gerou dist\index.html.
    exit /b 1
)

echo.
echo [2/5] Instalando dependencias declaradas...
"%PYTHON_EXE%" -m pip install -r requirements.txt
if errorlevel 1 (
    echo ERRO: falha ao instalar dependencias.
    exit /b 1
)

echo.
echo [3/5] Verificando sintaxe...
"%PYTHON_EXE%" -m compileall -q app tests main.py
if errorlevel 1 (
    echo ERRO: falha na verificacao de sintaxe.
    exit /b 1
)

echo.
echo [4/5] Executando testes...
"%PYTHON_EXE%" -m pytest -q
if errorlevel 1 (
    echo ERRO: os testes falharam. O executavel nao sera gerado.
    exit /b 1
)

echo.
echo [5/5] Gerando CIO.exe de arquivo unico...

"%PYTHON_EXE%" -m PyInstaller --noconfirm --clean --onefile --windowed --name CIO ^
    --distpath "%OUTPUT_ROOT%" --workpath "%BUILD_ROOT%" --specpath "%BUILD_ROOT%\spec" ^
    --collect-all pyxlsb --collect-all docx --collect-all pptx ^
    --collect-all openpyxl --collect-all xlrd --collect-all matplotlib --collect-all reportlab ^
    --add-data "%CD%\database\ponte.sql.example;database" ^
    --add-data "%CD%\desktop_ui\app\dist;desktop_ui\app\dist" ^
    --collect-all PySide6.QtWebEngineCore --collect-all PySide6.QtWebEngineWidgets --collect-all PySide6.QtWebChannel ^
    %DIAG_PYI_ARGS% ^
    --exclude-module PySide6.QtOpenGL ^
    --exclude-module PySide6.QtOpenGLWidgets ^
    main.py

if errorlevel 1 (
    echo ERRO: PyInstaller falhou.
    exit /b 1
)

if not exist "%OUTPUT_ROOT%\CIO.exe" (
    echo ERRO: PyInstaller terminou sem gerar CIO.exe.
    exit /b 1
)

echo.
echo BUILD CONCLUIDO.
echo Executavel: "%OUTPUT_ROOT%\CIO.exe"
echo Versao: 0.4.0

certutil -hashfile "%OUTPUT_ROOT%\CIO.exe" SHA256

echo.
echo Copie CIO.exe para um local com permissao de gravacao.
echo O banco persistente sera criado em data ao lado do executavel.

endlocal
