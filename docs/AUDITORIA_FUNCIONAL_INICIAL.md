# Auditoria funcional inicial — PONTE

Data: 2026-12-01. Escopo: repositório local `codex/phase0-ponte`, sem alterações de código nesta fase.

## Identificação e preservação

- HEAD: `23c5009` (`Adiciona identificação da versão EGT 0.1.0`).
- Alterações preexistentes preservadas: `.github/workflows/build-windows.yml`, `.github/workflows/egt-windows-build.yml`, `app/application.py`, `app/ui/ponte_shell.py`, `build/build_windows.bat`, `docs/EGT/MODELO_DADOS.md`, `app/domain/`, `tests/test_bridge_domain.py` e `tests/test_indicator_catalog.py`; também os relatórios e matrizes locais da auditoria anterior.
- Runtime: Python 3.12 + PySide6; persistência SQLite; empacotamento PyInstaller `onedir`.
- Entrada do executável: `app/application.py` inicia `PonteMainWindow` de `app/ui/ponte_shell.py`. `app/ui/main_window.py` e seus diálogos são legado funcional paralelo, não a janela do executável atual.
- Testes de referência já executados: `pytest` 198/198 e build Windows local anterior. Esses resultados são baseline do código/build então existente; não certificam mudanças futuras.
- Executável baseline: `dist/PONTE/PONTE.exe`, v0.1.0, SHA-256 `21380261988284D00ADB19DB420F081E0CF418F4350560BB718EC671C1B8544C` (produzido antes desta missão).
- Integridade/preservação: nenhum arquivo-fonte foi alterado nesta fase. O banco `dist/PONTE/data/registros.sqlite3` foi criado pelo smoke da auditoria anterior, está vazio de registros de negócio e passou `PRAGMA integrity_check=ok`. A cópia de smoke anterior e todo arquivo histórico ficam preservados.

## Estrutura e módulos

| Área | Implementação observada | Estado |
|---|---|---|
| Shell desktop | `PonteMainWindow`: Importar dados, Análise de engenharia e Relatórios | Ativo |
| Importação | `SpreadsheetExchange`, prévia CSV/Excel, escolha/gerenciamento de tabelas | Parcial; exige projeto de destino |
| Base tabular | `WorkspaceStore`: projetos, tabelas, colunas, tipos, registros, relações e fórmulas | Persistência/domain disponíveis; ciclo CRUD não conectado por inteiro ao shell |
| Análise | filtros numéricos, consulta e cartões/tabelas de indicadores | Parcial; resultado vazio foi observado no executável; cálculos dependem de dados e validação de domínio |
| Relatórios | exportação Excel, DOCX, PPTX e PDF com controles no shell | Ações existem; fluxo integrado com dados reais não foi auditado |
| Backup/restauração | `DatabaseBackupManager` e fluxo na antiga `MainWindow` | Implementação legada; não exposta no shell do executável atual |
| Documentos | `DocumentIndex`, scanner, biblioteca e associação em classes legadas; índice também é instanciado pelo shell | Fora do produto PONTE; não deve ficar acessível no fluxo oficial. Não apagar os dados/esquemas existentes nesta reorganização |
| Domínio de pontes/OAEs | `app/domain/bridges.py`, indicadores/catalog; validações tipadas e indicadores draft | Adaptar como dados/catálogos técnicos opcionais; não criar gestão de obras/projetos nem apresentar fórmula não aprovada |
| Dados de origem | `database/ponte.sql.example`, `dataset_store.py`, registros legados e workspace | Preservar; não existem dados comerciais validados para inventar exemplos |

## Persistência e dependências

`WorkspaceStore` usa o SQLite de `app.data.dataset_store.DEFAULT_STORE` e inicializa aditivamente `workspace_projects`, `workspace_tables`, `workspace_columns`, `workspace_records`, colunas/tipos, relações, fórmulas e versionamento de schema. `project_id` é chave estrangeira de tabelas e registros históricos; remover ou recriar esse eixo sem inventário e migração destruiria contexto. A reorganização deve ocultar a gestão de projetos na UI e preservar/reinterpretar o agrupamento apenas como compatibilidade interna, sem apagar linhas. A indexação documental usa tabelas próprias no mesmo banco, mais um motivo para não limpar ou trocar o arquivo SQLite.

Não foi possível confirmar nesta auditoria se há banco local de produção fora do diretório do pacote/distribuição; qualquer migração futura deverá descobrir e validar o caminho real em cópia antes da escrita. A presença do banco de teste da auditoria não equivale a base de usuário.

## Decisões de preservação

- Manter banco SQLite, migrações, tabelas, tipos, registros, relações, fórmulas, validação, importação/exportação e os indicadores técnicos existentes.
- Adaptar a navegação para catálogo/base técnica de materiais, custos e dados, completar o CRUD de tabelas/colunas/linhas e retirar a dependência visível de “Projeto de destino”.
- Retirar da experiência do PONTE os fluxos de gerenciamento de projetos/obras e biblioteca/indexação documental. Código e dados legados permanecem preservados até provar dependências e documentar eventual migração.
- Não inventar preços, taxas, composições, fórmulas ou registros reais. Campos sem fonte permanecem vazios/draft.

## Pendências de auditoria

- Inventariar contagens e integridade do banco efetivo no ambiente do usuário antes da migração; sem caminho de produção confirmado.
- Ligar ciclo completo CRUD ao shell e validar relações/fórmulas com banco descartável.
- Testar import/export, relatórios, backup/restauração pela interface, persistência e controles em executável atualizado.
- Windows 11, segunda resolução/escala e teste pós-reinício indisponíveis nesta máquina.
