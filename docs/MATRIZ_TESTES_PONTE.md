# Matriz de testes PONTE — 2026-11-30

| Caso | Evidencia | Status |
|---|---|---|
| Runtime Python isolado | CPython 3.12.16 em `Programs/ponte_v01/managed-python` | PASS |
| Dependencias | 49 pacotes instalados no `.venv` local | PASS |
| Suite existente | `.venv\Scripts\python.exe -m pytest -q`: 198 passed, 106.45 s | PASS |
| Suite via build | `cmd /c build\build_windows.bat`: 198 passed, 35.09 s | PASS |
| Compilacao sintatica | `compileall -q app tests main.py` dentro do script | PASS |
| PyInstaller onedir | Build terminou; 3.797 arquivos no pacote | PASS |
| Inicializacao sem Python | Janela `PONTE | Gestao de Dados de Engenharia` observada na copia smoke | PASS |
| Persistencia por store | Projeto, tabela, coluna e registro criados via `WorkspaceStore`; registro relido apos reabrir a store | PASS |
| Reabertura do executavel | App aberto novamente com banco semeado e fechamento normal; um registro permaneceu | PASS |
| Integridade SQLite | `PRAGMA integrity_check` retornou `ok`; 1 projeto e 1 registro | PASS |
| Interface completa / cada controle | Apenas janela principal validada; inventario e acionamento de todos os controles pendentes | NAO VALIDADO |
| CSV/Excel, validacao de planilha, relatorios e exportacoes | Suite cobre unidades isoladas; fluxo integrado na UI nao executado | PARCIAL |
| Backup, restauracao e recuperacao | Existem testes unitarios; fluxo integrado no executavel nao executado nesta rodada | PARCIAL |
| OCR em PDF digitalizado/imagem | Tesseract externo ausente ou nao confirmado | NAO VALIDADO |
| Windows 11 x64 | Host de teste Windows 10 Pro x64 build 19045 | NAO EXECUTADO |
| Preservacao de dados originais | Somente ambiente `Programs/ponte_v01/smoke` descartavel | PASS |

Resultados PASS se limitam ao comando/fluxo evidenciado na linha; nao implicam aceite integral do produto.

## Auditoria real de interface — executável `dist/PONTE/PONTE.exe`

Ambiente: Windows 10 Pro x64, build 19045, tela 1280x960, pacote PyInstaller onedir 0.1.0, SHA-256 `21380261988284D00ADB19DB420F081E0CF418F4350560BB718EC671C1B8544C`. Automação: Microsoft UI Automation no processo do executável indicado. O app criou `dist/PONTE/data/registros.sqlite3` (90.112 bytes); `PRAGMA integrity_check` retornou `ok`. Banco sem registros de negócio antes/depois dos fluxos de navegação.

| ID / componente | Comportamento esperado | Observado | Resultado | Defeito / correção | Evidência |
|---|---|---|---|---|---|
| IMP-01 Inicialização | Abrir tela principal do pacote produzido | Título `PONTE | Gestão de Dados de Engenharia`, versão 0.1.0 | PASS | — | UIA, PID 11592; exe SHA acima |
| NAV-01 Importar dados | Navegar à tela de entrada | Breadcrumb e cabeçalho “Importar tabela de engenharia” | PASS | — | Árvore UIA |
| IMP-02 Selecionar arquivo / cancelar | Seletor abrir e cancelamento não importar | Acionamento e ESC retornaram à janela principal | PASS | Seleção de planilha ainda não percorrida | UIA; cancelamento sem dados |
| IMP-03 Gerenciar tabelas | Exibir/ocultar área sem mutação | Alternância abriu e fechou o painel | PASS | CRUD não exercitado | UIA; workspace vazio |
| ANA-01 Navegação | Abrir análise | Cabeçalho “Filtros e indicadores” exibido | PASS | — | UIA |
| ANA-02 Aplicar filtros em base vazia | Não falhar nem inventar resultados | Mensagem de conjunto vazio persistiu | PASS | Filtros com dados pendentes | UIA |
| ANA-03 Limpar | Limpar filtros sem erro | Ação concluída | PASS | — | UIA |
| ANA-04 Indicadores/tabela | Exibir amostras e agregados corretos | Tela expôs 0 obras e “sem registros” | PARCIAL | Cálculos com registros reais não verificados | UIA; DB vazio |
| REP-01 Relatórios | Exibir controles de geração/exportação | Combos de gráfico/campos e botões Excel, Word, PowerPoint, PDF habilitados | PARCIAL | Exportação não executada | UIA; não gerou arquivos |
| A11Y-01 Nomes de campos | Controles editáveis expor nome/semântica acessível | Combos e campos de análise vieram sem nome acessível na árvore UIA | DEFEITO | Adicionar labels associadas/nome acessível e repetir auditoria | Snapshot UIA da página Análise |
| PERSIST-01 SQLite | Base abrir e manter integridade | DB local criado; `integrity_check=ok`; nenhum registro inserido nesta rodada | PASS limitado | Persistência de registros no executável já tem smoke separado; CRUD UI segue pendente | `dist/PONTE/data/registros.sqlite3` |
| LIFE-01 Encerramento | Fechar normalmente | Janela fechada com exit code 0 | PASS | — | UIA/processo Windows |
| UX-01 Revisão visual integral | Layout, foco, recorte, escala e estados em todas as telas | Inspeção da árvore acessível apenas em 1280x960 | NÃO VALIDADO | Capturas, resoluções/escalas e inspeção visual pendentes | Host Windows 10; uma resolução |
| ENV-01 Windows 11 / reinicialização | Validar execução e persistência após reboot | Ambiente indisponível | NÃO EXECUTADO | Requer host/VM Windows 11 e ensaio pós-reinício | Limitação do ambiente |

Esta rodada percorreu navegação e ações não destrutivas no executável real; não satisfaz a auditoria integral solicitada. Não houve importação/exportação nem alteração de documentos originais.
# Revalidação 2026-12-01 — catálogo técnico

| Área/controle | Esperado | Observado | Resultado | Defeito/correção | Evidência |
|---|---|---|---|---|---|
| Shell inicial | Abrir Base técnica com navegação PONTE focada em dados técnicos | Shell ativo navega por Base técnica, Importar, Análise e Relatórios; rotas de projetos/documentos não expostas | Aprovado (teste automatizado) | Removidas rotas do fluxo ativo; agrupamentos persistidos preservados | `tests/test_catalog_dialog.py` |
| Tabelas/colunas/registros | CRUD persistente | Fluxos CRUD e edição persistida verificados por diálogo de catálogo | Aprovado (teste automatizado) | Sem defeito observado no escopo exercitado | 5 testes de catálogo |
| Importação/exportação | CSV importado, editável e exportável | Importação CSV e exportação CSV exercitadas em base temporária | Aprovado (teste automatizado) | Importação não requer projeto de usuário | 5 testes de catálogo |
| Relações | Criar relação tipada entre colunas compatíveis | Relação persistida no fluxo de UI | Aprovado (teste automatizado) | Sem defeito observado no escopo exercitado | 5 testes de catálogo |
| Backup | Criar e verificar backup | Criar e verificar em teste; banco da nova distribuição íntegro | Aprovado (escopo parcial) | Restauração pela interface não auditada | Teste catálogo; `PRAGMA integrity_check=ok` |
| Executável Windows x64 | Abrir pacote gerado sem Python externo | Processo `PONTE.exe` iniciou; SQLite criou 9 tabelas | Aprovado (smoke) | Nenhum | SHA-256 registrado em `RELATORIO_FINAL_PONTE.md` |
| Auditoria integral de GUI/ambientes | Exercitar cada controle em Win10/11, escalas e reinicializações | Não completado | Pendente | Requer matriz manual e ambientes adicionais | Ver limites no relatório final |


## Revalidacao tecnica — 2026-12-08

| Verificacao | Evidencia | Resultado |
|---|---|---|
| Suite completa | `python -m pytest -q`: 212 passed, 19.83 s | PASS |
| Workspace e backups | 38 testes focados aprovados | PASS |
| Fechamento SQLite | `test_store_connection_is_closed_after_context` em `tests/test_workspace.py` | PASS |
| Contexto de conexao | `WorkspaceStore._connect()` agora garante commit/rollback e fechamento em `finally` | PASS |
| Diff | `git diff --check`, sem erros; apenas avisos LF/CRLF | PASS |
| Build Windows atualizado | Nao executado nesta revalidacao | PENDENTE |
| Auditoria funcional integral da GUI | Ainda nao concluida | PENDENTE |

Os 212 testes aprovados validam a suite automatizada atual. Nao substituem os ensaios funcionais pendentes da interface nem validam um novo executavel.
