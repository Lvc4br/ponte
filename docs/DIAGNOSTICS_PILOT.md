# Piloto CIO + Diagnostics

**Branch:** `feature/cio-diagnostics-pilot`  
**Estado:** adaptador opcional implementado; testes automatizados aprovados em seis combinações Windows/Ubuntu e Python 3.11–3.13. O CIO.exe empacotado com a DLL Diagnostics passou pelo smoke test headless e pelo Inspector no CI; artefato atualizado publicado (111.615.619 bytes). Teste manual em estação EGT e medições de recursos continuam pendentes.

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

O SDK Diagnostics 0.1.0 passou no CI Windows x64 e Ubuntu x64. O workflow baixa a DLL e o Inspector do artefato versionado e confere seus SHA-256 antes do build. A inclusão no bundle e a execução do CIO.exe empacotado foram aprovadas no workflow 48845717947.

## Eventos e privacidade

Somente códigos numéricos de ciclo de vida são emitidos. Nenhum nome de funcionário, máquina, caminho de arquivo, tabela, valor de engenharia, documento, planilha, conteúdo importado ou mensagem livre é transmitido ou gravado pelo adaptador.

O armazenamento é local:
- Windows: `%LOCALAPPDATA%/CIO/Diagnostics`
- Linux: `$XDG_STATE_HOME/cio/diagnostics` ou `~/.local/state/cio/diagnostics`

Não há conexão de rede nem envio automático.

## Próxima etapa do piloto

Próximas etapas:
1. testar manualmente o CIO.exe em uma estação EGT representativa;
2. adicionar códigos de operação estáveis para importação/exportação sem registrar conteúdo ou nomes de arquivos;
3. testar encerramento forçado, Runtime ausente, journal indisponível e impacto de CPU/memória/latência;
4. avaliar integração com Supervisor somente depois de revisar o protocolo e seus limites.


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


## Atualização — smoke test do CIO.exe empacotado (11/12/2026)

- Build e empacotamento [48845717947](https://github.com/Lvc4br/ponte/actions/runs/48845717947): **success**.
- Testes [48845717965](https://github.com/Lvc4br/ponte/actions/runs/48845717965): **6/6** Windows/Ubuntu × Python 3.11/3.12/3.13.
- `pyi-archive_viewer` confirmou a DLL no bundle.
- O CIO.exe empacotado foi executado em modo headless e o Inspector validou exatamente dois registros: evento 1 (início) e evento 6 (encerramento).
- Artefato [CIO-Windows-Python313](https://github.com/Lvc4br/ponte/actions/runs/48845717947/artifacts/16557071386), ID `16557071386`.
- CIO.exe: 111.615.619 bytes; SHA-256 `a59c650e67193fd2abbd9eb553e4612ed480f61b52671bbbf6f2cd7ca9e4b60b`.
- ZIP: 110.870.353 bytes; SHA-256 `4acbd43db1edc6a837063303dc18f61d051eb0e3592597ace8a428f16bf0f7cb`.

O teste CI fecha o fluxo de empacotamento e execução headless, mas não substitui teste interativo em hardware EGT, medição de CPU/RAM/latência ou teste de compatibilidade com Windows antigo.
