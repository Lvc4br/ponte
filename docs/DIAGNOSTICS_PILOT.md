# Piloto CIO + Diagnostics

**Branch:** `feature/cio-diagnostics-pilot`  
**Estado:** adaptador opcional implementado; testes automatizados aprovados em seis combinações Windows/Ubuntu e Python 3.11–3.13. Build do CIO.exe concluído e artefato publicado (111.495.036 bytes); integração com DLL real permanece pendente.

## Objetivo

CIO é o primeiro consumidor piloto do Diagnostics. A integração usa a ABI C pública por meio de `ctypes`, mantendo o Runtime desacoplado do SQLite, das tabelas de engenharia e do fluxo de importação/exportação.

## O que foi integrado

- Adaptador opcional em `app/diagnostics/runtime.py`.
- Verificação da versão ABI antes da inicialização.
- Eventos permitidos nesta etapa: início e encerramento do CIO.
- Diretório separado de diagnóstico, fora do banco de dados CIO.
- Ausência, incompatibilidade ou falha do Runtime não impede a inicialização nem o uso do CIO.
- Encerramento com timeout de 250 ms; nenhuma operação de diagnóstico controla o ciclo de vida do CIO.

## Como fornecer o binário

O consumidor nativo Windows deve ser compilado x64 para combinar com o CIO x64. Coloque `diagnostics_runtime.dll` em `vendor/diagnostics/` antes do build. O script de build adiciona a DLL ao bundle PyInstaller quando ela estiver presente; sem ela, o CIO é compilado normalmente e a integração permanece desativada.

O SDK Diagnostics 0.1.0 passou no CI Windows x64 e Ubuntu x64, e os ZIPs foram inspecionados. O hash da DLL e os hashes dos pacotes estão no [relatório do Diagnostics](https://github.com/Lvc4br/Diagnostics/blob/feature/reusable-sdk-package/docs/REPORT_2026-12-11_SDK_CIO_STATUS.md). A DLL ainda não foi copiada para este branch em `vendor/diagnostics/`; não copiar DLL de build desconhecido.

## Eventos e privacidade

Somente códigos numéricos de ciclo de vida são emitidos. Nenhum nome de funcionário, máquina, caminho de arquivo, tabela, valor de engenharia, documento, planilha, conteúdo importado ou mensagem livre é transmitido ou gravado pelo adaptador.

O armazenamento é local:
- Windows: `%LOCALAPPDATA%/CIO/Diagnostics`
- Linux: `$XDG_STATE_HOME/cio/diagnostics` ou `~/.local/state/cio/diagnostics`

Não há conexão de rede nem envio automático.

## Próxima etapa do piloto

Depois de o pacote nativo ser produzido e validado pelo CI:
1. executar CIO com a DLL empacotada e confirmar os eventos no Inspector;
2. adicionar códigos de operação estáveis para importação/exportação sem registrar conteúdo ou nomes de arquivos;
3. testar encerramento forçado, Runtime ausente, journal indisponível e impacto de CPU/memória/latência;
4. integrar Supervisor somente depois de existir protocolo IPC validado.


## Estado de CI — 11/12/2026

- Testes automatizados: [run 48836756402](https://github.com/Lvc4br/ponte/actions/runs/48836756402), seis combinações Windows/Ubuntu + Python 3.11/3.12/3.13 aprovadas.
- Build Windows: [run 48836756405](https://github.com/Lvc4br/ponte/actions/runs/48836756405). Build concluído com sucesso: CIO.exe 111.495.036 bytes, SHA-256 `3c2b325293e7f3c79c8e5e9c2a282742a1cb026c5035cf58132fb355256984df`; artefato [CIO-Windows-Python313](https://github.com/Lvc4br/ponte/actions/runs/48836756405/artifacts/16552710307). Esse build não inclui a DLL Diagnostics.
- O teste com DLL nativa dentro do CIO.exe ainda não foi realizado.
- Relatório detalhado: [REPORT_DIAGNOSTICS_PILOT_2026-12-11.md](REPORT_DIAGNOSTICS_PILOT_2026-12-11.md).


## Atualização — SDK incluído no bundle (11/12/2026)

O CI agora baixa a prerelease versionada [Diagnostics Runtime 0.1.0 experimental — Windows x64](https://github.com/Lvc4br/Diagnostics/releases/tag/runtime-v0.1.0-experimental-ci2), confere os hashes da DLL e do Inspector e os utiliza nos testes/build.

- Testes [48839192471](https://github.com/Lvc4br/ponte/actions/runs/48839192471): 6/6 jobs aprovados; o teste nativo carregou a DLL em Windows e confirmou dois eventos persistidos com o Inspector.
- Build [48839192516](https://github.com/Lvc4br/ponte/actions/runs/48839192516): concluído com sucesso; artefato [CIO-Windows-Python313](https://github.com/Lvc4br/ponte/actions/runs/48839192516/artifacts/16553197688).
- CIO.exe: 111.613.691 bytes; SHA-256 `db8d2c931bd9dbbb22026e82ec62c05f3cae3665978c36e5beeedf4c9a5e6d05`.
- ZIP do artefato: 110.868.388 bytes; SHA-256 `e828c9e198bd268ffe3ba90552661e4b43254a72d89263d2fc6c914636c60dfc`.
- A inspeção do binário confirmou a referência `diagnostics\\diagnostics_runtime.dll` dentro do bundle. Um novo passo de CI foi adicionado para validar isso diretamente com `pyi-archive_viewer`.

**Não confundir:** a DLL dentro do bundle e o teste nativo isolado já foram comprovados; ainda falta executar o CIO.exe empacotado no Windows e confirmar a carga da DLL pelo bootloader PyInstaller, seguido de inspeção do journal.
