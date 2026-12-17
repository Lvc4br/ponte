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
    echo ERRO: Python nao encontrado.
    exit /b 1
)

set "OUTPUT_ROOT=dist-light"
set "BUILD_ROOT=build-light"
if defined PONTE_OUTPUT_ROOT (
    set "OUTPUT_ROOT=%PONTE_OUTPUT_ROOT%\dist-light"
    set "BUILD_ROOT=%PONTE_OUTPUT_ROOT%\build-light"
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
set "BRAND_PYI_ARGS="
if exist "assets\brand\egt_logo_home.png" if exist "assets\brand\egt_logo_header.png" (
    echo Logotipos EGT locais encontrados; incluindo no executavel privado.
    set "BRAND_PYI_ARGS=--add-data ""%CD%\assets\brand;assets\brand"""
) else (
    echo Logotipos EGT nao encontrados; build seguira sem identidade visual privada.
)
if exist "vendor\diagnostics\diagnostics_runtime.dll" (
    echo Diagnostics Runtime encontrado; incluindo no CIO.exe.
    set "DIAG_PYI_ARGS=--add-binary ""%CD%\vendor\diagnostics\diagnostics_runtime.dll;diagnostics"""
) else (
    echo Diagnostics Runtime ausente; CIO sera gerado sem o modulo nativo opcional.
)

echo.
echo [1/4] Verificando sintaxe...
"%PYTHON_EXE%" -m compileall -q app tests main.py
if errorlevel 1 exit /b 1

echo.
echo [2/4] Executando testes...
"%PYTHON_EXE%" -m pytest -q
if errorlevel 1 (
    echo ERRO: testes falharam; build cancelado.
    exit /b 1
)

echo.
echo [3/4] Gerando CIO.exe otimizado (one-file)...

"%PYTHON_EXE%" -m PyInstaller --noconfirm --clean --onefile --windowed --name CIO ^
    --distpath "%OUTPUT_ROOT%" --workpath "%BUILD_ROOT%" --specpath "%BUILD_ROOT%\spec" ^
    --add-data "%CD%\database\ponte.sql.example;database" ^
    %BRAND_PYI_ARGS% ^
    %DIAG_PYI_ARGS% ^
    --exclude-module pandas ^
    --exclude-module pytest ^
    --exclude-module matplotlib.tests ^
    --exclude-module matplotlib.testing ^
    --exclude-module matplotlib.sphinxext ^
    --exclude-module matplotlib.backends._backend_gtk ^
    --exclude-module matplotlib.backends._backend_tk ^
    --exclude-module matplotlib.backends._backend_wx ^
    --exclude-module tkinter ^
    --exclude-module PySide6.QtOpenGL ^
    --exclude-module PySide6.QtOpenGLWidgets ^
    main.py

if errorlevel 1 (
    echo ERRO: PyInstaller falhou.
    exit /b 1
)

if not exist "%OUTPUT_ROOT%\CIO.exe" (
    echo ERRO: CIO.exe nao foi gerado.
    exit /b 1
)

echo.
echo [4/4] Calculando tamanho e SHA-256...
for %%I in ("%OUTPUT_ROOT%\CIO.exe") do set "SIZE=%%~zI"
echo CIO.exe bytes: %SIZE%
echo Versao: 1.0.0
powershell -NoProfile -Command "$f = Get-Item '%OUTPUT_ROOT%\CIO.exe'; if ($f.Length -gt 97000000) { Write-Error ('Limite excedido: ' + $f.Length + ' bytes (maximo 97000000).'); exit 1 }; Write-Host ('Limite aprovado: ' + $f.Length + ' / 97000000 bytes.')"
if errorlevel 1 exit /b 1
certutil -hashfile "%OUTPUT_ROOT%\CIO.exe" SHA256

endlocal
