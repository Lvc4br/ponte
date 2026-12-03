# Changelog

## Diretriz EGT — reorientação do produto CIO

- O produto passa a ser definido como **Cadastro Índice Obras (CIO)**, destinado exclusivamente à manutenção e consulta de tabelas de engenharia.
- Ficam fora do escopo aprovado: gerenciamento de projetos/obras, relacionamentos genéricos, fórmulas genéricas, associação documental, scanner e GED.
- O CIO será desktop Windows, local-first e utilizável offline; não há versão web, sincronização remota ou dependência de servidor/banco corporativo aprovada.
- O documento [EGT_CIO_SCOPE.md](docs/EGT_CIO_SCOPE.md) registra o escopo e o plano de adequação.
- Esta alteração é documental. A implementação existente ainda precisa de auditoria e adequação; nenhum recurso foi removido por este commit.

## Histórico técnico anterior

O código da branch main contém uma implementação anterior de gerenciador genérico de dados/documentos, incluindo workspace de projetos, colunas tipadas, relacionamentos, fórmulas, scanner e biblioteca documental. Esses elementos são registrados como estado histórico do repositório e não como escopo final aprovado para o CIO.

Antes de qualquer distribuição, executar inventário de código, testes de regressão, build Windows e homologação do escopo revisado.
