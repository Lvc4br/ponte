# Relatorio de build e validacao Windows — PONTE

Data: 2026-11-30
Repositorio: `C:\0000\luca toniolo\auditoria\ponte`
Branch/HEAD: `codex/phase0-ponte` / `23c5009b3739d7b1d05042b1158899cf0c2cba96`

## Diagnostico

- Python 3.13, PySide6, SQLite, pandas, openpyxl e PyInstaller estao declarados no projeto. Ponto de entrada: `main.py`; janela: `PonteMainWindow`; persistencia principal: SQLite em `data/registros.sqlite3`, relativo a pasta do aplicativo.
- O script anterior empacotava `EGT.exe` em modo onefile, apagava saídas existentes e nao instalava os requisitos do projeto. Foi alterado para instalar `requirements.txt`, compilar, executar pytest e gerar `dist/PONTE/PONTE.exe` em onedir. O script recusa sobrescrever esse destino.
- Workflow atualizado para verificar e publicar a pasta inteira (DLLs, plugins Qt e recursos), e a interface agora identifica o aplicativo como PONTE.
- Nenhum banco ou dado de usuario foi lido, alterado ou copiado.

## Evidencias

| Verificacao/comando | Resultado | Evidencia/erro |
|---|---|---|
| `Get-Location; git status --short --branch; git branch --show-current; git rev-parse HEAD; git diff` | PASS | Raiz, branch `codex/phase0-ponte` e HEAD registrados. Alteracoes preexistentes preservadas: `docs/EGT/MODELO_DADOS.md`, `app/domain/`, `tests/test_bridge_domain.py` e `tests/test_indicator_catalog.py`. |
| `python --version; py -0p; where.exe python; where.exe py` | BLOCKED | Nenhum runtime no PATH; `python.exe` resolve apenas para alias da Microsoft Store. |
| `winget install --id Python.Python.3.13 --scope user --force ...` | FAIL | Python 3.13.17 constava como instalado, mas o registro apontava para `Programs/ponte_v01/python-runtime` inexistente. Reinstalacao terminou com codigo 1603; log apontou falha 0x80070643 ao gravar componente de PATH nesse destino. |
| Instalador verificado, destino `ponte/.runtime`, opcoes sem PATH/atalhos | BLOCKED | Processo retornou 0, mas `.runtime/python.exe` nao foi criado e o registro continuou apontando para o caminho ausente. |
| `python -m pip install -r requirements.txt` | BLOCKED | Nao executado: runtime indisponivel. |
| `python -m compileall -q app tests main.py`; `python -m pytest -q` | BLOCKED | Nao executados: runtime indisponivel; nenhuma contagem de testes presumida. |
| Inicializacao da UI, verificacao SQLite e build PyInstaller | BLOCKED | Dependem do runtime e das dependencias. Nenhum executavel foi gerado ou validado. |
| `git diff --check` | PASS | Sem erros de whitespace; Git apenas alertou que normalizara LF para CRLF em `build_windows.bat`. |

## Procedimento para remover o bloqueio

1. Reinstale Python 3.13 para o usuario usando o instalador oficial em um destino existente, por exemplo `%LocalAppData%\Programs\Python\Python313`, com pip habilitado. O registro atual referencia um destino antigo que nao existe.
2. Na raiz do repositorio, execute:

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m compileall -q app tests main.py
.\.venv\Scripts\python.exe -m pytest -q
.\.venv\Scripts\python.exe main.py
build\build_windows.bat
```

3. Copie a pasta completa `dist\PONTE` para uma pasta gravavel e execute `PONTE.exe` fora do ambiente Python. Confira persistencia criando um registro, fechando e reabrindo. Mantenha a subpasta `data` ao atualizar o executavel.

## Estado da entrega

O pipeline e as referencias de pacote agora apontam para PONTE onedir, mas a entrega executavel permanece **BLOCKED** ate haver runtime Python funcional. Nao houve validacao de fluxo funcional, integridade SQLite, build nem smoke test fora do ambiente de desenvolvimento.

## Atualizacao de execucao — 2026-11-30

### Ambiente e build

- Runtime isolado: CPython 3.12.16, instalado por `uv` em `C:\0000\luca toniolo\Programs\ponte_v01\managed-python`. O runtime anterior em `python-runtime` falha com `0xC0000135` (runtime incompleto, `python313.dll` ausente).
- Ambiente do projeto: `.venv` com as 49 dependencias declaradas; `pip` foi adicionado ao venv porque `uv venv` cria ambiente sem pip por padrao.
- `cmd /c build\build_windows.bat`: PASS. O script compilou sintaxe, executou a suite e produziu `dist\PONTE\PONTE.exe` em modo onedir.
- Plataforma: Windows 10 x64, build `10.0.19045`; PyInstaller 6.22.3; PySide6 6.12.0.
- Suite: `198 passed in 106.45s` na chamada direta e `198 passed in 35.09s` na chamada do script de build; nenhuma falha ou teste ignorado foi reportado.

### Smoke test do pacote

- Cópia descartavel utilizada: `C:\0000\luca toniolo\Programs\ponte_v01\smoke` (separada do pacote final e sem dados originais).
- Executavel abriu como processo congelado; a janela principal foi observada com titulo `PONTE | Gestao de Dados de Engenharia` e fechou por mensagem normal da janela.
- Banco SQLite descartavel criado pela aplicacao. Um projeto, tabela, coluna e registro de teste foram gravados usando `WorkspaceStore` e persistiram após reabertura do store e do aplicativo.
- `PRAGMA integrity_check`: `ok`; contagens finais: 1 projeto e 1 registro.
- Este smoke test confirma inicializacao, persistencia basica e fechamento. Nao cobre interacao completa de todos os controles, importacao real CSV/Excel, relatorios, backup/restauracao ou OCR.

### Artefatos

- Versao declarada: `0.1.0` (`app/version.py`).
- Pacote onedir: `dist\PONTE\` — 3.797 arquivos, 291.398.085 bytes.
- Executavel principal: `dist\PONTE\PONTE.exe` — 25.148.918 bytes.
- SHA-256 do executavel: `21380261988284D00ADB19DB420F081E0CF418F4350560BB718EC671C1B8544C`.

### Limitacoes e status

- Classificacao: **PARCIAL**. Ha pacote Windows x64 real, testes automatizados aprovados e smoke test de inicializacao/persistencia; ainda faltam validacao funcional dos fluxos de negocio e inventario/ensaio de controles.
- Windows 11 nao disponivel para teste neste ambiente.
- Tesseract nao foi empacotado; OCR de scans/imagens depende de instalacao externa. OCR nao foi validado.
- Aviso nao fatal no PyInstaller: `matplotlib.tests` sem dados de baseline. A analise e o build continuaram e terminaram com sucesso.
- Nenhum banco ou documento de producao foi acessado ou alterado. A pasta `Programs\ponte_v01\smoke` contem somente dados descartaveis de validacao.
