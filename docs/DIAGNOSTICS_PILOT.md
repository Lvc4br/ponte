# Piloto CIO + Diagnostics

**Branch:** `feature/cio-diagnostics-pilot`  
**Estado:** integração inicial por adaptador; Runtime nativo ainda não está empacotado no repositório CIO.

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

O binário não é versionado neste repositório enquanto o pacote experimental do Diagnostics não tiver CI concluído e uma versão/artefato rastreável. Não copiar DLL de build desconhecido.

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
