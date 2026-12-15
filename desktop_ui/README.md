# CIO 0.4.0 — interface desktop Lovable

A pasta `app` contém a interface React baseada nos componentes, rotas e estilos do projeto Lovable aprovado. O diretório `lovable-reference` preserva o snapshot original usado como referência.

## Prévia local

Requisitos: Node.js 22+ e as dependências Python do repositório.

```powershell
Set-Location desktop_ui\app
npm install
npm run build
Set-Location ..\..
python main.py
```

A janela desktop usa o WebView2 já instalado no Windows (via pywebview), sem empacotar outro Chromium. A API Python/JavaScript lê e grava os dados na `WorkspaceStore` SQLite local. CSV/XLSX são lidos no navegador embarcado; exportações são salvas em arquivo local e relatórios PDF usam a janela nativa de impressão do WebView2.

## Executável

Execute `build\build_windows.bat` na raiz do repositório. O script compila o frontend antes do empacotamento PyInstaller e inclui os arquivos estáticos no CIO.exe. O WebView2 Runtime e o .NET Framework 4.6.2+ são pré-requisitos do host; o WebView2 já vem no Windows 11 e na maioria dos Windows 10.

## Regras de dados

- Não há envio de registros para o Lovable ou outro serviço remoto.
- O frontend não contém registros de demonstração.
- Tabelas e linhas são persistidas na base SQLite local já usada pelo repositório; defina `CIO_DB_PATH` para reutilizar explicitamente a base da cópia estável ao executar em um worktree.
- A interface só habilita as telas após carregar a base; se a leitura falhar, mostra erro e permite tentar novamente.
- O snapshot original permanece em `lovable-reference` para comparação visual.
