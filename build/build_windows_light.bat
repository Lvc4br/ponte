@echo off
setlocal EnableExtensions
cd /d "%~dp0.."

set "PYTHON=python"
if exist ".venv\Scripts\python.exe" set "PYTHON=.venv\Scripts\python.exe"

%PYTHON% --version >nul 2>&1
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

if not exist "%OUTPUT_ROOT%" mkdir "%OUTPUT_ROOT%"
if not exist "%BUILD_ROOT%" mkdir "%BUILD_ROOT%"

echo [1/4] Verificando sintaxe...
%PYTHON% -m compileall -q app tests main.py
if errorlevel 1 exit /b 1

echo [2/4] Executando testes...
%PYTHON% -m pytest -q
if errorlevel 1 (
    echo ERRO: testes falharam; build cancelado.
    exit /b 1
)

echo [3/4] Gerando CIO.exe otimizado (one-file)...
%PYTHON% -m PyInstaller --noconfirm --clean --onefile --windowed --name CIO ^
    --distpath "%OUTPUT_ROOT%" --workpath "%BUILD_ROOT%" --specpath "%BUILD_ROOT%\spec" ^
    --add-data "%CD%\database\ponte.sql.example;database" ^
    --exclude-module pandas ^
    --exclude-module pytest ^
    --exclude-module matplotlib.tests ^
    --exclude-module matplotlib.testing ^
    --exclude-module matplotlib.sphinxext ^
    --exclude-module matplotlib.backends._backend_gtk ^
    --exclude-module matplotlib.backends._backend_tk ^
    --exclude-module matplotlib.backends._backend_wx ^
    --exclude-module tkinter ^
    main.py

if errorlevel 1 (
    echo ERRO: PyInstaller falhou.
    exit /b 1
)

if not exist "%OUTPUT_ROOT%\CIO.exe" (
    echo ERRO: CIO.exe nao foi gerado.
    exit /b 1
)

echo [4/4] Calculando tamanho e SHA-256...
for %%I in ("%OUTPUT_ROOT%\CIO.exe") do set "SIZE=%%~zI"
echo CIO.exe bytes: %SIZE%
powershell -NoProfile -Command "$f = Get-Item '%OUTPUT_ROOT%\CIO.exe'; if ($f.Length -gt 97000000) { Write-Error ('Limite excedido: ' + $f.Length + ' bytes (maximo 97000000).'); exit 1 }; Write-Host ('Limite aprovado: ' + $f.Length + ' / 97000000 bytes.')"
if errorlevel 1 exit /b 1
certutil -hashfile "%OUTPUT_ROOT%\CIO.exe" SHA256

endlocal
