# Relatório — integração piloto do Diagnostics no CIO

**Data:** 11/12/2026  
**Branch:** `feature/cio-diagnostics-pilot`  
**Pull request:** [#17 — integração Diagnostics](https://github.com/Lvc4br/ponte/pull/17)  
**SDK consumido:** Diagnostics Runtime 0.1.0 experimental

## 1. Objetivo

Validar o CIO como primeiro consumidor real do Diagnostics, mantendo separação entre observabilidade e dados de engenharia. O Runtime não deve controlar o ciclo de vida do CIO nem bloquear suas operações.

## 2. Implementação presente no branch

- Adaptador opcional `app/diagnostics/runtime.py` por Python `ctypes`.
- Verificação da versão ABI antes da inicialização.
- Emissão restrita a eventos numéricos de início e encerramento.
- Diretório de dados de diagnóstico separado do banco e das tabelas do CIO.
- Se a DLL não existir, for incompatível ou não inicializar, o CIO continua sem Diagnostics.
- Encerramento com timeout limitado.
- Script de build inclui a DLL quando disponibilizada em `vendor/diagnostics/diagnostics_runtime.dll`.
- Testes verificam o modo sem DLL e rejeição de códigos fora do escopo do adaptador.

Não são registrados nomes de funcionários, nomes de máquinas, caminhos, conteúdo de tabelas, valores de engenharia, planilhas, documentos, dados pessoais ou mensagens livres.

## 3. Resultado dos testes automatizados

Workflow [48836756402](https://github.com/Lvc4br/ponte/actions/runs/48836756402): **success** em todas as seis combinações:
- Ubuntu + Python 3.11, 3.12 e 3.13.
- Windows + Python 3.11, 3.12 e 3.13.

A aprovação confirma os testes automatizados do branch, não a integração nativa ponta a ponta com a DLL.

## 4. Build do executável

Workflow [48836756405](https://github.com/Lvc4br/ponte/actions/runs/48836756405): na última consulta, instalação de dependências, verificação de sintaxe e testes haviam passado. O passo de geração do `CIO.exe` ainda estava em execução; verificação de arquivos e upload do artefato ainda não haviam começado.

Portanto, o estado não deve ser descrito como “CIO.exe final validado”. A conclusão exige:
1. build terminar com sucesso;
2. artefato ser publicado e baixado/inspecionado;
3. executar o CIO com a DLL nativa dentro do bundle;
4. confirmar eventos usando o Inspector;
5. comprovar que ausência/falha do Runtime não interrompe o CIO.

## 5. Estado do pacote SDK

O SDK foi aprovado em CI Windows x64 e Ubuntu x64 no workflow Diagnostics [48836710127](https://github.com/Lvc4br/Diagnostics/actions/runs/48836710127). Os ZIPs foram gerados e inspecionados. A DLL Windows x64 tem 248.320 bytes.

A DLL ainda não foi copiada para este branch em `vendor/diagnostics/`; por isso, o CI do CIO ainda não comprova o executável com a DLL incluída. A incorporação deve usar o artefato oficial e seu hash registrado no relatório do Diagnostics, não uma DLL local sem procedência.

## 6. Próximas ações

1. Aguardar conclusão do build do CIO e inspecionar o artefato.
2. Adicionar a DLL validada a `vendor/diagnostics/` no branch de integração.
3. Ajustar o empacotamento para incluir também os recursos necessários ao carregamento da DLL.
4. Executar teste real CIO → Runtime → journal → Inspector.
5. Medir tamanho adicional, RAM, CPU e latência.
6. Expandir os eventos apenas para códigos de operação estáveis, sem conteúdo de engenharia.
7. Só integrar Supervisor depois de especificar e validar IPC e confirmação de persistência independente.

## 7. Limites

O piloto não representa integração de produção. Supervisor, IPC, autenticação entre processos, criptografia, Manager, transmissão, retenção e validação em hardware EGT ainda não existem ou não foram validados. O PR permanece draft e não foi mesclado.


## 8. Aditivo — build Windows concluído

Após a redação inicial, o workflow [48836756405](https://github.com/Lvc4br/ponte/actions/runs/48836756405) terminou com sucesso. O executável foi gerado, verificado e publicado:

- [Artefato CIO-Windows-Python313](https://github.com/Lvc4br/ponte/actions/runs/48836756405/artifacts/16552710307).
- `CIO.exe`: 111.495.036 bytes.
- SHA-256 do executável: `3c2b325293e7f3c79c8e5e9c2a282742a1cb026c5035cf58132fb355256984df`.
- SHA-256 do ZIP Actions: `d9e7acef5dfb20324a1773a3680646943ddb6e4de360c57f59a85375bf42720b`.
- ZIP foi baixado e inspecionado; contém `CIO.exe`.

O build foi gerado **sem a DLL Diagnostics**, pois ela ainda não está em `vendor/diagnostics/`. Assim, o artefato comprova o pacote CIO autônomo, não a integração nativa. Também não houve execução interativa do executável no ambiente de CI: o workflow validou build, presença do arquivo e publicação.


## 9. Aditivo — SDK nativo incluído no CIO.exe (11/12/2026)

O SDK foi disponibilizado por release versionada do Diagnostics:
[runtime-v0.1.0-experimental-ci2](https://github.com/Lvc4br/Diagnostics/releases/tag/runtime-v0.1.0-experimental-ci2).
O workflow do CIO baixa a DLL e o Inspector e verifica os SHA-256 antes de executar os testes e gerar o pacote.

### Testes com DLL real

Workflow [48839192471](https://github.com/Lvc4br/ponte/actions/runs/48839192471): **6/6 jobs aprovados**, Windows e Ubuntu com Python 3.11, 3.12 e 3.13. Nos três jobs Windows, o teste nativo:
- carregou a DLL com `ctypes`;
- conferiu a versão da ABI;
- inicializou o Runtime;
- emitiu evento de início e encerramento;
- verificou o journal com `diag_inspect.exe`, confirmando dois registros válidos (eventos 1 e 6).

### Build com SDK incluído

Workflow [48839192516](https://github.com/Lvc4br/ponte/actions/runs/48839192516): **success**. O build incluiu a DLL na distribuição PyInstaller e publicou o artefato [CIO-Windows-Python313](https://github.com/Lvc4br/ponte/actions/runs/48839192516/artifacts/16553197688).

- `CIO.exe`: 111.613.691 bytes.
- SHA-256 do executável: `db8d2c931bd9dbbb22026e82ec62c05f3cae3665978c36e5beeedf4c9a5e6d05`.
- ZIP do artefato: 110.868.388 bytes.
- SHA-256 do ZIP: `e828c9e198bd268ffe3ba90552661e4b43254a72d89263d2fc6c914636c60dfc`.
- Comparação com o build anterior sem DLL (111.495.036 bytes): aumento de 118.655 bytes no executável.
- O ZIP foi baixado e inspecionado. A imagem PE contém a referência interna `diagnostics\\diagnostics_runtime.dll`, consistente com a inclusão do binário no arquivo PyInstaller.

### Verificação adicional do bundle

Foi acrescentado ao workflow Windows o passo `Verificar DLL dentro do bundle PyInstaller`, que usa `pyi-archive_viewer` e falha se `diagnostics_runtime.dll` não estiver dentro do CIO.exe. Essa checagem será confirmada pela execução CI seguinte.

### Limite ainda aberto

A inspeção do arquivo comprova a presença da DLL no bundle, e o teste nativo separado comprova a carga da DLL e persistência do journal. **Ainda não foi executado o CIO.exe empacotado com a DLL no mesmo processo**, portanto a inicialização/extração pelo bootloader PyInstaller e o fluxo completo executável → Runtime → journal → Inspector continuam pendentes. Também faltam medições de CPU, RAM, latência e teste em máquinas EGT/Windows 7.


## 10. Aditivo — smoke test do CIO.exe empacotado aprovado (11/12/2026)

O workflow [48845717947](https://github.com/Lvc4br/ponte/actions/runs/48845717947) concluiu com **success** em todas as etapas:
- download da DLL/Inspector do SDK validado e conferência SHA-256;
- testes automatizados e build do executável;
- inspeção do arquivo PyInstaller com `pyi-archive_viewer`, encontrando `diagnostics\\diagnostics_runtime.dll` dentro do CIO.exe;
- execução do CIO.exe empacotado em modo headless `--diagnostics-self-test`;
- verificação do journal produzido pelo próprio CIO.exe usando `diag_inspect.exe`;
- publicação do artefato Windows.

O log confirma:
- sequência 1: evento 1 (início);
- sequência 2: evento 6 (encerramento);
- `Validated records: 2`.

A matriz de testes [48845717965](https://github.com/Lvc4br/ponte/actions/runs/48845717965) concluiu **6/6 combinações aprovadas**: Windows e Ubuntu com Python 3.11, 3.12 e 3.13.

### Artefato verificado
- Artifact ID: `16557071386`
- Nome: `CIO-Windows-Python313`
- ZIP: 110.870.353 bytes; SHA-256 `4acbd43db1edc6a837063303dc18f61d051eb0e3592597ace8a428f16bf0f7cb`.
- `CIO.exe`: 111.615.619 bytes; SHA-256 `a59c650e67193fd2abbd9eb553e4612ed480f61b52671bbbf6f2cd7ca9e4b60b`.
- O ZIP foi baixado e inspecionado; contém o executável único.

**Conclusão atualizada:** a integração do SDK dentro do CIO.exe e o fluxo automatizado executável → DLL Diagnostics → journal → Inspector estão aprovados em CI. Isso não equivale a teste interativo manual em uma estação EGT, nem comprova Windows 7, hardware antigo, ausência de impacto de CPU/RAM ou tolerância a falhas físicas. O CIO permanece piloto, e o PR #17 continua Draft.


## 11. Preparação do teste manual em estação local — 14/12/2026

O repositório recebeu:
- `scripts/test-diagnostics-pilot.ps1`: valida a presença da DLL e do Inspector, compila o CIO em diretório temporário quando executado com `-Build`, roda o self-test headless e valida os eventos 1/6 e o SHA-256 do journal antes/depois da inspeção;
- `docs/CIO_DIAGNOSTICS_LOCAL_TEST.md`: instruções para obter o SDK Windows x64 e executar o teste no VS Code.

O SDK de teste mais recente está no artefato [diagnostics-runtime-beta-windows](https://github.com/Lvc4br/Diagnostics/actions/runs/49305725174/artifacts/16762295825). Para este teste, copiar somente `bin/diagnostics_runtime.dll` e `bin/diag_inspect.exe` para `vendor/diagnostics/`.

**Importante:** este é um piloto Runtime-only. Supervisor ainda não é iniciado pelo CIO. O teste manual no computador e a abertura interativa da interface continuam pendentes; o CI anterior [48845717947](https://github.com/Lvc4br/ponte/actions/runs/48845717947) já havia validado o smoke headless do CIO empacotado, mas usava uma versão anterior do SDK.
