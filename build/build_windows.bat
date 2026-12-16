@echo off
setlocal EnableExtensions
cd /d "%~dp0.."

where node >nul 2>&1
if errorlevel 1 (
    echo ERRO: Node.js 22 ou superior nao encontrado no PATH.
    exit /b 1
)
where dotnet >nul 2>&1
if errorlevel 1 (
    echo ERRO: .NET SDK 10 nao encontrado no PATH.
    exit /b 1
)

if not defined CIO_OUTPUT_ROOT set "CIO_OUTPUT_ROOT=C:\0000\CIO-BUILD-0.4.0"
if exist "%CIO_OUTPUT_ROOT%\CIO.exe" (
    echo ERRO: "%CIO_OUTPUT_ROOT%\CIO.exe" ja existe.
    echo O executavel existente sera preservado. Escolha outra CIO_OUTPUT_ROOT.
    exit /b 1
)
if not exist "%CIO_OUTPUT_ROOT%" mkdir "%CIO_OUTPUT_ROOT%"
if errorlevel 1 exit /b 1

echo.
echo [1/3] Instalando dependencias da interface React...
pushd desktop_ui\app
call npm install --no-audit --no-fund
if errorlevel 1 (
    popd
    echo ERRO: npm install falhou.
    exit /b 1
)
echo.
echo [2/3] Compilando a interface React original...
call npm run build
if errorlevel 1 (
    popd
    echo ERRO: compilacao React falhou.
    exit /b 1
)
popd
if not exist "desktop_ui\app\dist\index.html" (
    echo ERRO: interface React nao encontrada.
    exit /b 1
)

echo.
echo [3/3] Publicando CIO 0.4.0 em C#/.NET 10...
dotnet publish "desktop\CIO.Desktop\CIO.Desktop.csproj" -c Release -r win-x64 --self-contained true -p:PublishSingleFile=true -p:IncludeNativeLibrariesForSelfExtract=true -p:EnableCompressionInSingleFile=true -o "%CIO_OUTPUT_ROOT%"
if errorlevel 1 (
    echo ERRO: dotnet publish falhou.
    exit /b 1
)
if not exist "%CIO_OUTPUT_ROOT%\CIO.exe" (
    echo ERRO: CIO.exe nao foi gerado.
    exit /b 1
)

echo.
echo BUILD CIO 0.4.0 CONCLUIDO.
echo Executavel: "%CIO_OUTPUT_ROOT%\CIO.exe"
echo Banco local: "%CIO_OUTPUT_ROOT%\data\registros.sqlite3"
for %%F in ("%CIO_OUTPUT_ROOT%\CIO.exe") do echo Tamanho: %%~zF bytes
certutil -hashfile "%CIO_OUTPUT_ROOT%\CIO.exe" SHA256
endlocal
