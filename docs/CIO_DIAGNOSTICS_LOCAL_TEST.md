# Piloto local CIO + Diagnostics

## Objetivo e limite

Este roteiro valida o Runtime nativo dentro do CIO em Windows x64. Nesta fase, o CIO envia somente dois eventos numéricos: início (1) e encerramento (6). Nenhum conteúdo de engenharia, arquivo, planilha, nome de funcionário, caminho ou texto livre deve ser enviado.

**Supervisor ainda não está integrado ao ciclo de vida do CIO.** O teste valida CIO → Runtime → journal local → Inspector. Não é teste de produção nem de Windows 7/x86.

## Preparar a DLL

1. Abra [Diagnostics — Runtime native POC](https://github.com/Lvc4br/Diagnostics/actions/runs/49305725174).
2. Baixe o artefato **diagnostics-runtime-beta-windows**.
3. Extraia o ZIP. O pacote CMake contém a pasta **bin**.
4. Copie **bin/diagnostics_runtime.dll** para **vendor/diagnostics/diagnostics_runtime.dll**.
5. Copie **bin/diag_inspect.exe** para **vendor/diagnostics/diag_inspect.exe**.
6. Não copie executáveis de teste do Diagnostics para o CIO.

## Teste pelo VS Code

1. Abra a pasta do repositório CIO no VS Code.
2. Selecione Terminal → Run Task → **CIO: testar Diagnostics (build + smoke)**.
3. Aguarde o build e o teste terminarem. O VS Code abrirá o terminal de resultados.

Alternativamente, abra Terminal → New Terminal (PowerShell) e execute:

    powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\test-diagnostics-pilot.ps1 -Build

O script usa o ambiente .venv se ele existir, executa os testes e compila o CIO em uma pasta temporária separada, sem sobrescrever dist/CIO.exe. Depois executa o modo headless de teste e inspeciona o journal.

Resultado esperado:
- processo CIO retorna código 0;
- journal contém os dois eventos de ciclo de vida esperados;
- Inspector informa **Validated records: 2**;
- SHA-256 do journal permanece igual antes/depois da inspeção.

O relatório e os logs ficam em %TEMP%\CIO-Diagnostics-Pilot\diagnostics-test-results\.

## Teste interativo do CIO

Depois do teste headless aprovado:
1. Abra o executável de teste gerado em %TEMP%\CIO-Diagnostics-Pilot\dist\CIO.exe.
2. Confirme que a interface abre e que as funções existentes continuam operacionais.
3. Feche o CIO normalmente.
4. Não use banco ou documentos reais para o primeiro teste. Use uma cópia descartável.

## Se falhar

Não desative antivírus ou políticas corporativas. Preserve REPORT.txt e os logs do build/Inspector. Envie o erro e o relatório para análise. Não tente instalar como serviço nem habilitar envio de rede.

## Limitações conhecidas

- Apenas Windows x64 foi validado em CI.
- O Runtime opera localmente e sem transmissão ao Manager.
- Supervisor/IPC seguro v3 ainda não está integrado ao CIO.
- Não há medição de impacto em hardware EGT nem compatibilidade comprovada com Windows 7.
