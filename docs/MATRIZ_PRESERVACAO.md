# Matriz de preservação funcional — PONTE

Avaliação da branch `codex/phase0-ponte` (HEAD `23c5009`), anterior a alterações de implementação da missão. “RETIRAR” significa retirar da experiência funcional do produto, preservando banco, dados e módulos até análise de dependências.

| Função/módulo | Classe | Justificativa técnica / ação | Estado da evidência |
|---|---|---|---|
| Base SQLite, migrações, dados existentes | MANTER | Fonte local e compatibilidade; proibir limpeza/recriação | Schema fonte inspecionado; produção externa ainda não inventariada |
| Tabelas, colunas, tipos e linhas | MANTER + ADAPTAR | Essenciais ao catálogo técnico; ligar ciclo CRUD completo ao shell; hoje shell não oferece cadastro completo de linhas/colunas | API `WorkspaceStore` existe; UI ativa incompleta |
| Validação, relações, fórmulas | MANTER | Requisitos da base estruturada; validar tipos/FK e preservar fórmula | Código e testes existentes; fluxo integral no executável pendente |
| Busca, filtros, ordenação e consulta | MANTER | Núcleo de pesquisa técnica/econômica | Análise/filtros no shell; cobertura real com base populada pendente |
| Importação/exportação tabular | MANTER + ADAPTAR | Ingestão/exportação de custos e parâmetros; remover escolha de projeto e integrar com a base técnica | Exchange e ações existentes; import/export UI real pendente |
| Indicadores e domínio de pontes/OAEs | MANTER + ADAPTAR | Preservar campos e indicadores existentes; manter rascunhos sem fórmula aprovada; posicionar como catálogo técnico, não gestão de obra | Domínio/testes existentes; integração persistente parcial |
| Relatórios | MANTER + ADAPTAR | Relatórios devem refletir registros pesquisados e fonte/unidades | Botões ligados ao exportador; fluxo com dados reais pendente |
| Backup, verificação e restauração | MANTER + ADAPTAR | Proteção de dados indispensável; tornar acessível no shell, testar em cópia | Implementado na janela legada; não exposto no shell ativo |
| Gestão/criação de projetos e obras | RETIRAR da UI PONTE | Fora da responsabilidade do produto; o campo `project_id` existente é legado de agrupamento, não pode ser removido sem migração reversível | Presente em UI legada e fluxo de importação/analysis |
| Associação e biblioteca/indexação documental | RETIRAR da UI PONTE | Responsabilidade do GED; preservar o catálogo/banco histórico sem permitir novos fluxos no PONTE | Módulos legados; rota de documentos não aparece na navegação ativa; índice é instanciado |
| Dados fictícios/preços/indicadores presumidos | RETIRAR | Não há fonte validada; risco de decisão de engenharia/comercial incorreta | Documentação do produto exige valores ausentes em branco/draft |

Nenhuma tabela ou linha será excluída com base somente nesta matriz. Remoção física requer inventário de dados, dependências, backup e migração aprovada/testada.
