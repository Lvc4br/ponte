# Diretriz EGT — Cadastro Índice Obras (CIO)

**Situação:** escopo funcional definido; adequação do código pendente de auditoria e implementação.  
**Aplicação:** Cadastro Índice Obras (CIO), anteriormente associado ao nome PONTE.

## 1. Finalidade

O CIO será uma aplicação desktop para consulta e manutenção de **tabelas de engenharia** utilizadas pela EGT. Seu papel é organizar dados tabulares técnicos, permitindo que o usuário trabalhe diretamente nas tabelas.

O CIO não é um gerenciador genérico de projetos, documentos ou processos.

## 2. Escopo funcional aprovado

- Criar e excluir tabelas de engenharia.
- Adicionar, editar e excluir colunas.
- Adicionar, editar e excluir linhas/registros.
- Editar os valores diretamente em uma grade, com fluxo de trabalho semelhante ao de uma planilha.
- Consultar, filtrar e localizar dados tabulares.
- Importar e exportar formatos tabulares, quando a função estiver validada.
- Preservar os dados locais e oferecer mecanismos controlados de backup e recuperação.

## 3. Fora do escopo do CIO

Não implementar como parte do CIO:

- Cadastro ou gerenciamento de projetos/obras.
- Workspace ou hierarquia de projetos para agrupar tabelas.
- Relacionamentos genéricos entre tabelas.
- Fórmulas ou motor de cálculo genérico.
- Associação ou gerenciamento de documentos.
- Scanner, GED ou biblioteca documental.
- Integração web, SaaS, sincronização remota ou API pública.
- Dependência de servidor ou banco de dados corporativo.

O GED permanece como aplicação separada para documentos e desenhos técnicos.

## 4. Plataforma e operação

- Aplicativo desktop para Windows, distribuído como executável `.exe`.
- Operação local-first e funcionamento das funções essenciais sem internet.
- A conexão com a internet é opcional e não deverá ser necessária para abrir o programa, consultar ou editar os dados locais.
- Nenhuma integração web está aprovada ou será desenvolvida nesta etapa.
- O banco corporativo e a atualização do servidor EGT são iniciativas separadas. O CIO não deverá presumir que essa infraestrutura já existe.
- O armazenamento local atual deverá ser preservado durante a evolução, com migrações controladas e backup antes de mudanças estruturais.

## 5. Padrão de qualidade e liberação

Cada versão deverá ter identificação, histórico de alterações, testes automatizados, relatório de validação, instruções de instalação e hash SHA-256 do pacote liberado.

Antes de atualizar uma instalação com dados existentes, executar backup e validar o procedimento de recuperação. Não realizar migrações destrutivas sem plano de reversão.

Erros relevantes deverão gerar logs técnicos sem credenciais ou conteúdo confidencial desnecessário. O diagnóstico deverá identificar versão, módulo, operação, horário, gravidade e identificador do evento.

## 6. Metas e limites

- Tamanho de pacote: meta de referência de até 100 MB; precisa ser medido no artefato real.
- Compatibilidade: Windows x64, com testes em equipamentos equivalentes aos computadores de menor capacidade da EGT.
- Desempenho, consumo de memória e tempo de inicialização: medir em homologação; não declarar metas como atingidas sem evidência.
- Não presumir compatibilidade integral com Excel.

## 7. Situação do repositório

A branch `main` ainda contém implementação e documentação de um gerenciador genérico, incluindo conceitos que não pertencem ao escopo aprovado do CIO. Este documento registra a direção do produto; **não significa que essas funções já foram removidas do código**.

Próximas etapas técnicas:
1. Inventariar módulos, tabelas, telas, comandos e testes existentes.
2. Mapear cada recurso como manter, adaptar, desativar ou remover.
3. Preservar e migrar os dados que forem compatíveis com o modelo final.
4. Remover gradualmente os conceitos fora do escopo, com testes de regressão.
5. Validar o executável e o banco local antes de qualquer distribuição.

Nenhuma mudança de código ou migração de dados é autorizada apenas por este documento.
