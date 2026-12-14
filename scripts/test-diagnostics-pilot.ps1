param([switch]$Build, [string]$OutputRoot = (Join-Path $env:TEMP "CIO-Diagnostics-Pilot"))
$ErrorActionPreference = "Stop"
$repoRoot = Split-Path -Parent $PSScriptRoot
$vendor = Join-Path $repoRoot "vendor\diagnostics"
$dll = Join-Path $vendor "diagnostics_runtime.dll"
$inspector = Join-Path $vendor "diag_inspect.exe"
if (-not (Test-Path -LiteralPath $dll -PathType Leaf)) { throw "Diagnostics Runtime DLL ausente: $dll. Copie o binario do pacote Windows para vendor\diagnostics." }
if (-not (Test-Path -LiteralPath $inspector -PathType Leaf)) { throw "Inspector ausente: $inspector. Copie diag_inspect.exe do pacote Windows." }

if ($Build) {
    $outputDist = Join-Path $OutputRoot "dist"
    if (Test-Path -LiteralPath (Join-Path $outputDist "CIO.exe")) { throw "CIO.exe ja existe em $outputDist. Preserve-o e informe outro -OutputRoot." }
    New-Item -ItemType Directory -Force -Path $OutputRoot | Out-Null
    $previousOutputRoot = $env:PONTE_OUTPUT_ROOT
    try {
        $env:PONTE_OUTPUT_ROOT = $OutputRoot
        Push-Location $repoRoot
        try {
            & $env:ComSpec /d /c "build\build_windows.bat"
            if ($LASTEXITCODE -ne 0) { throw "Build do CIO falhou com codigo $LASTEXITCODE." }
        } finally { Pop-Location }
    } finally {
        if ($null -eq $previousOutputRoot) { Remove-Item Env:\PONTE_OUTPUT_ROOT -ErrorAction SilentlyContinue }
        else { $env:PONTE_OUTPUT_ROOT = $previousOutputRoot }
    }
    $exe = Join-Path $outputDist "CIO.exe"
} else { $exe = Join-Path $repoRoot "dist\CIO.exe" }
if (-not (Test-Path -LiteralPath $exe -PathType Leaf)) { throw "CIO.exe nao encontrado: $exe. Execute com -Build." }

$resultsRoot = Join-Path (Join-Path $OutputRoot "diagnostics-test-results") (Get-Date -Format "yyyyMMdd-HHmmss")
$journalDir = Join-Path $resultsRoot "journal"
New-Item -ItemType Directory -Force -Path $journalDir | Out-Null
$stdout = Join-Path $resultsRoot "cio-self-test.stdout.log"
$stderr = Join-Path $resultsRoot "cio-self-test.stderr.log"
$process = Start-Process -FilePath $exe -ArgumentList @("--diagnostics-self-test", ('"' + $journalDir + '"')) -WorkingDirectory $repoRoot -Wait -PassThru -NoNewWindow -RedirectStandardOutput $stdout -RedirectStandardError $stderr
if ($process.ExitCode -ne 0) { throw "CIO Diagnostics self-test falhou. Exit=$($process.ExitCode). Consulte $stdout e $stderr." }

$journal = Join-Path $journalDir "events.bin"
if (-not (Test-Path -LiteralPath $journal -PathType Leaf)) { throw "CIO terminou sem criar o journal: $journal" }
if ((Get-Item -LiteralPath $journal).Length -lt 144) { throw "Journal menor que o minimo esperado para dois eventos." }
$before = (Get-FileHash -LiteralPath $journal -Algorithm SHA256).Hash
$inspectOut = Join-Path $resultsRoot "inspector.stdout.log"
$inspectErr = Join-Path $resultsRoot "inspector.stderr.log"
$inspect = Start-Process -FilePath $inspector -ArgumentList @(('"' + $journal + '"')) -WorkingDirectory $repoRoot -Wait -PassThru -NoNewWindow -RedirectStandardOutput $inspectOut -RedirectStandardError $inspectErr
$after = (Get-FileHash -LiteralPath $journal -Algorithm SHA256).Hash
$inspection = (Get-Content -LiteralPath $inspectOut -Raw -ErrorAction SilentlyContinue) + (Get-Content -LiteralPath $inspectErr -Raw -ErrorAction SilentlyContinue)
if ($inspect.ExitCode -ne 0) { throw "Inspector rejeitou o journal. Exit=$($inspect.ExitCode). Consulte $inspectOut." }
foreach ($expected in @("event=1", "event=6", "Validated records: 2")) {
    if ($inspection -notmatch [regex]::Escape($expected)) { throw "Resultado do Inspector nao contem '$expected'. Consulte $inspectOut." }
}
if ($before -ne $after) { throw "Inspector alterou o journal. SHA-256 divergente." }
$exeHash = (Get-FileHash -LiteralPath $exe -Algorithm SHA256).Hash
$report = @("CIO + Diagnostics — teste local", "Data: $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')", "Executavel: $exe", "CIO.exe SHA-256: $exeHash", "Journal: $journal", "Journal SHA-256: $before", "Inspector exit code: $($inspect.ExitCode)", "Eventos esperados: inicio (1), encerramento (6)", "Resultado: PASS")
$reportPath = Join-Path $resultsRoot "REPORT.txt"
$report | Set-Content -LiteralPath $reportPath -Encoding UTF8
Write-Host "PASS — CIO.exe -> Diagnostics Runtime -> journal -> Inspector"
Write-Host "Relatorio: $reportPath"
Write-Host "SHA-256 CIO.exe: $exeHash"
Write-Host "SHA-256 journal: $before"
