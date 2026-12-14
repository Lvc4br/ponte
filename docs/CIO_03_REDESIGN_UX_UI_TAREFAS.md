# CIO 0.3.0 — Plano de redesign, UX/UI e evolução

> **Objetivo:** evoluir o Cadastro Índice Obras (CIO) de uma aplicação funcional para um software profissional de consulta e manutenção de tabelas de engenharia, sem comprometer os dados, os recursos já validados ou a compatibilidade com computadores antigos.

## Referência de partida

- Versão funcional de referência: **0.2.0**.
- Último build registrado: **14/12/2026**.
- Testes automatizados no build de referência: **217 aprovados**.
- Teste manual: executável abriu normalmente.
- Tamanho informado pelo usuário: aproximadamente **104 MB**. O registro técnico do build foi de **107.409.917 bytes** (aprox. 102,4 MiB).
- A tela de importação (captura 53) foi considerada boa e deve ser preservada, salvo ajustes de consistência visual.
- Este documento é um plano de trabalho; os itens não estão implementados apenas por constarem aqui.

## Regras de execução

- [ ] Preservar a versão 0.2.0 como baseline funcional e manter um caminho de retorno.
- [ ] Trabalhar em branch de desenvolvimento; não alterar diretamente a baseline.
- [ ] Antes de cada mudança estrutural, identificar os componentes e os testes afetados.
- [ ] Não alterar regras de negócio, fórmulas ou estrutura do banco apenas para resolver problemas visuais.
- [ ] Não remover correções de bugs ou dependências necessárias em busca de redução de tamanho.
- [ ] Manter o funcionamento local-first e a compatibilidade com máquinas Windows antigas como requisitos de projeto.
- [ ] Atualizar testes e documentação junto com cada funcionalidade modificada.

## 1. Auditoria inicial da interface e arquitetura

- [ ] Mapear a janela principal, navegação lateral, navegação interna e componentes compartilhados.
- [ ] Identificar os arquivos responsáveis por: tabelas de engenharia, importação, análise, relatórios e configurações.
- [ ] Identificar comandos duplicados entre telas e definir uma única localização para cada operação.
- [ ] Levantar os estados de navegação: tela ativa, seleção atual, retorno, cancelamento, carregamento, vazio e erro.
- [ ] Registrar resolução mínima e comportamento atual em janelas redimensionadas.
- [ ] Criar inventário visual dos componentes reutilizáveis (botões, campos, tabelas, diálogos, menus e cartões).
- [ ] Verificar acessibilidade básica: contraste, tamanho de fonte, foco por teclado e rótulos compreensíveis.

**Critério de aceite:** mapa da arquitetura de UI e inventário dos problemas concluídos antes de refatorar as telas.

## 2. Estrutura global, navegação e configurações

- [ ] Definir hierarquia consistente entre navegação principal, navegação de seção e ações da tela.
- [ ] Reduzir elementos de navegação interna que consomem espaço útil, especialmente em Conjuntos de dados.
- [ ] Padronizar títulos, identificação da tela atual, ações primárias e ações secundárias.
- [ ] Garantir que voltar, avançar, cancelar e trocar de seção tenham comportamento previsível.
- [ ] Evitar perda silenciosa de seleção ou de alterações não salvas ao navegar.
- [ ] Criar área de configurações acessível e identificável.
- [ ] Adicionar opção de aparência **Claro / Escuro** (e avaliar opção Sistema, se viável).
- [ ] Persistir a preferência de tema entre reinicializações.
- [ ] Aplicar temas de forma consistente a tabelas, diálogos, menus, gráficos, mensagens e componentes.
- [ ] Padronizar estados de carregamento, vazio, sucesso, aviso e erro.

**Critérios de aceite:**
- O usuário consegue identificar em qual módulo e seção está.
- A navegação não provoca perda inesperada de contexto ou dados.
- A preferência de tema permanece após fechar e reabrir o CIO.
- Os dois temas mantêm legibilidade e contraste adequados.

## 3. Tabelas de engenharia

- [ ] Reduzir a quantidade de botões visíveis.
- [ ] Remover comandos repetidos que já pertencem a outras telas ou ao contexto global.
- [ ] Organizar ações por contexto: tabela, coluna e registro.
- [ ] Reposicionar a grade para ocupar corretamente a área principal.
- [ ] Exibir claramente o nome da tabela selecionada no cabeçalho da área de trabalho.
- [ ] Implementar renomeação de tabelas.
- [ ] Validar nomes vazios, duplicados ou inválidos antes de renomear.
- [ ] Solicitar confirmação quando a operação exigir e apresentar mensagens compreensíveis.
- [ ] Garantir que renomear preserve registros, colunas, relacionamentos e integridade do banco.
- [ ] Melhorar largura e legibilidade de cabeçalhos e valores; evitar truncamentos desnecessários.
- [ ] Revisar formatação de datas e números sem modificar os valores armazenados.
- [ ] Revisar comportamento em tabelas largas e em resoluções menores.

**Critérios de aceite:**
- A tabela selecionada tem nome visível e inequívoco.
- É possível renomear uma tabela sem perda de dados.
- Ações aparecem no contexto correto, sem duplicação desnecessária.
- A grade é a área visual predominante da tela.

## 4. Importação

- [ ] Preservar a organização atual da tela de importação (captura 53), considerada satisfatória.
- [ ] Fazer somente ajustes necessários para alinhar tipografia, cores, espaçamentos e componentes ao padrão global.
- [ ] Manter o fluxo de importação existente e suas validações.
- [ ] Garantir que mensagens para o usuário sejam claras e que detalhes técnicos permaneçam disponíveis no log.
- [ ] Revalidar importação e tratamento de erros após alterações compartilhadas de UI.

**Critério de aceite:** nenhuma regressão no fluxo de importação; mudanças visuais limitadas à consistência do design system.

## 5. Análise de engenharia

- [ ] Reorganizar a tela para apresentar filtros e tabela de resultados simultaneamente, sem exigir rolagem para localizar a grade.
- [ ] Posicionar os filtros junto à tabela, em área compacta e clara.
- [ ] Reduzir o espaço ocupado pela navegação interna de Conjuntos de dados.
- [ ] Priorizar a tabela de resultados como área principal.
- [ ] Evitar rolagens internas aninhadas quando não forem necessárias.
- [ ] Apresentar abaixo da tabela um resumo estatístico dos registros encontrados.
- [ ] Incluir, conforme aplicabilidade do indicador: quantidade de registros válidos, média, mínimo, máximo e desvio padrão.
- [ ] Calcular o resumo somente sobre os registros retornados pelos filtros ativos.
- [ ] Exibir unidade e identificação do indicador em cada estatística.
- [ ] Tratar valores ausentes, inválidos e não numéricos sem distorcer os cálculos.
- [ ] Não apresentar indicadores apenas cadastrados como se fossem resultados calculados.
- [ ] Validar fórmulas, definições e unidades com a regra técnica correspondente antes de exibir resultados de engenharia.
- [ ] Definir estados claros para ausência de filtros, nenhum resultado e erro de cálculo.

**Critérios de aceite:**
- Filtros e resultados permanecem visíveis na área de trabalho em resolução suportada.
- O resumo fica abaixo da grade e corresponde exatamente ao conjunto filtrado.
- Estatísticas identificam unidade, quantidade de amostras e tratamento de valores ausentes.
- Nenhum indicador é apresentado como calculado sem regra validada.

## 6. Relatórios

- [ ] Levantar os objetivos reais do módulo e os tipos de relatório necessários para tabelas de engenharia.
- [ ] Permitir selecionar tabela/conjunto de dados e variáveis relevantes.
- [ ] Permitir filtros e agrupamentos compatíveis com os tipos de dados.
- [ ] Validar a seleção de campos numéricos, categóricos e temporais.
- [ ] Evitar usar índice interno do registro como variável técnica padrão.
- [ ] Criar prévia do relatório antes da exportação.
- [ ] Evoluir a configuração de gráficos e seus rótulos, unidades, escalas e legendas.
- [ ] Separar exportação de dados tabulares da geração de relatórios formatados.
- [ ] Revisar formatos de exportação existentes e preservar compatibilidade.
- [ ] Criar layout de relatório profissional, com título, origem dos dados, filtros aplicados, data de geração e identificação das unidades.
- [ ] Tratar conjuntos vazios e falhas de exportação com mensagens claras.

**Critério de aceite:** o módulo permite montar, conferir e exportar um relatório coerente com os dados selecionados, sem depender de configurações ambíguas.

## 7. Design system e consistência visual

- [ ] Definir paleta oficial para tema claro e escuro.
- [ ] Definir tipografia, tamanhos, pesos e hierarquia de títulos.
- [ ] Padronizar espaçamentos, margens, alinhamentos e dimensões de controles.
- [ ] Padronizar botões primários, secundários, terciários e destrutivos.
- [ ] Padronizar campos, seletores, tabelas, cartões, menus e diálogos.
- [ ] Definir ícones consistentes e com rótulos acessíveis.
- [ ] Padronizar feedback visual de foco, seleção, hover, desabilitado e carregamento.
- [ ] Evitar excesso de cartões, bordas, sombras e elementos decorativos.
- [ ] Priorizar densidade informacional adequada a tabelas técnicas.

**Critério de aceite:** componentes equivalentes têm aparência e comportamento equivalentes em todos os módulos.

## 8. Mensagens, confiabilidade e UX

- [ ] Revisar mensagens de erro para explicar o problema e a ação possível ao usuário.
- [ ] Separar mensagens amigáveis de detalhes técnicos destinados ao suporte.
- [ ] Garantir logs técnicos úteis sem expor dados sensíveis de engenharia.
- [ ] Confirmar operações destrutivas ou difíceis de reverter.
- [ ] Informar claramente quando uma ação está em andamento, terminou ou falhou.
- [ ] Prever estados vazios, falhas de leitura, falhas de gravação e ausência de permissões.
- [ ] Verificar preservação de seleção e contexto ao trocar de módulo.
- [ ] Testar navegação por teclado nas operações principais.
- [ ] Realizar testes de tarefa com fluxos reais, usando dados fictícios ou anonimizados.

## 9. Auditoria do tamanho do executável

**Hipótese a verificar:** o aumento de tamanho pode estar relacionado a correções de bugs que adicionaram dependências, módulos ou recursos ao pacote. Isso ainda não foi comprovado.

- [ ] Registrar tamanho exato em bytes do build 0.2.0 e o método de medição.
- [ ] Recuperar, quando disponíveis, tamanhos e manifests de builds anteriores para comparação.
- [ ] Comparar versões de dependências e arquivos incluídos pelo PyInstaller.
- [ ] Gerar relatório dos maiores módulos, bibliotecas e recursos empacotados.
- [ ] Identificar dependências adicionadas por correções recentes e confirmar se são realmente necessárias.
- [ ] Verificar imports indiretos e módulos coletados automaticamente.
- [ ] Avaliar exclusões seguras de módulos de teste, exemplos e recursos não utilizados em runtime.
- [ ] Não excluir componentes sem executar testes e validar as telas/recursos afetados.
- [ ] Comparar builds com e sem Diagnostics Runtime, mantendo claro o escopo de cada pacote.
- [ ] Medir tempo de inicialização, memória e funcionamento além do tamanho do arquivo.
- [ ] Definir meta de referência: aproximar ou ficar abaixo de 100 MB, se tecnicamente viável sem perda de confiabilidade ou compatibilidade.

**Critério de aceite:** toda redução deve ser justificada por evidência, manter os testes e preservar as funcionalidades necessárias. Se a meta de tamanho exigir compromissos prejudiciais, priorizar confiabilidade e documentar o resultado.

## 10. Testes e validação da versão 0.3.0

- [ ] Manter a suíte existente como baseline e investigar qualquer teste que falhe.
- [ ] Criar testes para renomeação de tabelas e integridade dos dados.
- [ ] Criar testes para tema claro/escuro e persistência da preferência.
- [ ] Criar testes para filtros e estatísticas da análise.
- [ ] Criar testes de seleção, prévia e exportação de relatórios.
- [ ] Revalidar importação.
- [ ] Testar resolução menor, redimensionamento e navegação entre todos os módulos.
- [ ] Testar inicialização e encerramento do executável empacotado.
- [ ] Testar em computador de baixo desempenho e sem privilégios administrativos, quando disponível.
- [ ] Registrar tamanho, hash, tempo de abertura e resultado dos testes do pacote candidato.

**Critério de aceite:** versão 0.3.0 aprovada em testes automatizados e manuais, sem regressões conhecidas nos fluxos essenciais.

## 11. Preparação para 0.9.0 e 1.0.0

- [ ] Congelar escopo funcional da candidata 0.9.0.
- [ ] Corrigir problemas encontrados na bateria de testes.
- [ ] Revisar documentação de instalação, uso, backup e limitações.
- [ ] Revisar pacote de distribuição, dependências e avisos de segurança.
- [ ] Confirmar comportamento local-first e localização dos dados.
- [ ] Validar em ambiente Windows representativo dos computadores de destino.
- [ ] Aprovar a candidata 0.9.0.
- [ ] Publicar a versão 1.0.0 somente após aprovação dos critérios de qualidade e distribuição.

---

## Registro de decisões

| Data | Decisão |
|---|---|
| 14/12/2026 | 0.2.0 é a baseline funcional; build abriu normalmente e 217 testes passaram. |
| 14/12/2026 | 0.3.0 será dedicada ao redesign, usabilidade e evolução dos módulos. |
| 14/12/2026 | A tela de importação será preservada como referência. |
| 14/12/2026 | Análise deve reunir filtros, tabela e resumo estatístico na mesma área de trabalho. |
| 14/12/2026 | O CIO deverá oferecer tema claro e escuro com preferência persistente. |
| 14/12/2026 | O tamanho do executável será auditado; a relação com correções de bugs é hipótese, não conclusão. |
| 14/12/2026 | 0.9.0 será candidata; 1.0.0 dependerá de testes finais, documentação e pacote revisado. |

## Fora do escopo deste plano

- Reintroduzir gerenciamento de projetos ou recursos que não pertençam ao escopo aprovado do CIO.
- Alterar regras de engenharia sem validação técnica.
- Remover correções de bugs apenas para reduzir o executável.
- Introduzir serviços em nuvem como requisito para o funcionamento normal.
