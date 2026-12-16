# CIO 0.4.0 — arquitetura desktop C#

## Objetivo
Executar a interface React original do CIO dentro de uma janela Windows nativa, sem reconstruir os componentes visuais em outro toolkit.

## Componentes
- **Desktop:** C# / WPF sobre .NET 10.
- **Renderização:** Microsoft Edge WebView2 Runtime.
- **Interface:** React + TypeScript + CSS do projeto Lovable, compilados como arquivos locais.
- **Persistência:** SQLite via Microsoft.Data.Sqlite.
- **Dados:** o host usa o mesmo arquivo local `data/registros.sqlite3` utilizado pelo armazenamento anterior do CIO. Na primeira abertura, registros existentes na tabela `records` são copiados para uma tabela de workspace chamada `Dados migrados da versão anterior`, na coleção `Infraestrutura`. Os campos `source_file` e `source_sheet` são preservados como `arquivo_origem` e `aba_origem`, e o ID antigo fica registrado em `registro_legado_id`. A tabela `records` e `imported_excel_files` originais não são apagadas nem alteradas. Um marcador transacional impede importação duplicada em aberturas futuras.

## Comunicação
O host C# injeta uma ponte compatível com a API anterior `window.pywebview.api`. A interface React mantém os mesmos componentes e solicita `loadWorkspace`, `saveWorkspace`, `loadPreferences` e `savePreferences`. As mensagens trafegam pelo canal local do WebView2; nenhum dado é enviado para serviços externos.

## Compilação
Pré-requisitos de desenvolvimento:
- Node.js 22 ou superior.
- .NET 10 SDK.
- Windows x64.

Execute `build\\build_windows.bat`. Por padrão, o pacote é criado em `C:\\0000\\CIO-BUILD-0.4.0`. Para escolher outro destino, defina `CIO_OUTPUT_ROOT`. O script não sobrescreve um `CIO.exe` que já exista no destino.

O executável é publicado self-contained com runtime .NET incluído. O WebView2 Runtime é um pré-requisito separado e precisa estar instalado na máquina.

## Compatibilidade
O alvo suportado desta arquitetura é Windows 10 versão 1809 ou posterior e Windows 11, x64. Windows 7 não é suportado pelo .NET 10/WebView2 atual. Em máquinas Windows 7, a aplicação não deve ser distribuída; será necessário um produto legado separado ou atualização do sistema operacional.

## Dados e segurança
- Banco SQLite no diretório `data` ao lado do executável.
- Perfil do WebView2 no mesmo diretório de dados.
- Sem elevação administrativa (`asInvoker`).
- Sem envio de dados para nuvem.
- Não instalar o executável em `Program Files` se a estação não tiver permissões de escrita; usar uma pasta de trabalho autorizada, como uma pasta sob `C:\\0000`.

## Estado da migração
Esta branch estabelece o host C#, a ponte SQLite, a migração não destrutiva dos registros antigos e o pipeline de publicação. O teste SQLite automatizado cria uma base legada temporária, verifica a cópia dos registros e confirma que as tabelas antigas permanecem intactas. Os módulos Python de domínio e os testes legados permanecem no repositório durante a transição; o executável principal deixa de depender do runtime Python/PyInstaller. A validação visual final ainda exige abrir a build em Windows e comparar as cinco telas com a referência Lovable.
