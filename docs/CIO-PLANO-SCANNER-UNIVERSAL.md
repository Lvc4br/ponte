# Plano — Scanner Universal de Planilhas do CIO

**Branch:** `feature/cio-scanner-universal`  
**Status:** planejamento técnico; ainda não representa implementação concluída.  
**Escopo:** scanner e importação inteligente de planilhas Excel/CSV.

## 1. Objetivo

Desenvolver um scanner universal capaz de analisar arquivos de planilhas com múltiplas abas e estruturas heterogêneas, identificar regiões tabulares e seus contextos, e preparar uma importação segura para o CIO.

O scanner não deve depender de uma lista fechada de tipos de dados de engenharia. A taxonomia específica utilizada pela EGT será fornecida posteriormente e incorporada ao classificador em uma etapa própria.

## 2. Princípios obrigatórios

1. **Nenhuma perda silenciosa:** todo conteúdo legível relevante deve ser preservado ou explicitamente contabilizado como não interpretado.
2. **Não inventar equivalências:** cabeçalhos iguais, nomes parecidos ou valores coincidentes não bastam para unir tabelas.
3. **Não bloquear por desconhecimento:** conteúdo não classificado deve continuar importável, preservado em estrutura separada/genérica e acompanhado de aviso.
4. **Consolidar somente o que for compatível:** tabelas com mesma estrutura semântica podem ser reunidas em uma tabela final; dados de natureza diferente permanecem separados.
5. **Rastreabilidade:** registrar arquivo, aba, região, linha e coluna de origem sempre que possível.
6. **Prévia antes de gravar:** apresentar o resultado da análise e permitir conferência antes de persistir os dados.
7. **Compatibilidade:** preservar os fluxos existentes de CSV, grade, filtros, catálogo/persistência SQLite e exportação XLSX.

## 3. Arquitetura de análise em camadas

### Camada A — Varredura do arquivo

- Enumerar todas as abas, incluindo abas ocultas quando o leitor permitir.
- Registrar abas visíveis/ocultas, dimensões utilizadas e quantidade de células preenchidas.
- Identificar fórmulas, valores disponíveis, intervalos mesclados, linhas/colunas ocultas e tabelas nativas do Excel.
- Inventariar gráficos, imagens e objetos quando a biblioteca/formato permitir; registrar limitações sem alegar preservação que não foi implementada.
- Distinguir abas vazias de abas com conteúdo.

### Camada B — Análise por aba

Classificar provisoriamente a aba como uma ou mais destas categorias, sem usar o nome da aba como critério único:

- dados tabulares;
- relatório/texto;
- resumo/indicadores;
- parâmetros/configurações;
- cadastro/metadados;
- conteúdo gráfico/visual;
- conteúdo misto;
- não classificado.

Uma aba pode conter várias categorias ao mesmo tempo. O nome da aba é apenas uma evidência contextual.

### Camada C — Detecção de regiões

- Localizar regiões independentes de conteúdo.
- Detectar cabeçalhos em diferentes posições e ordens.
- Identificar início/fim de tabelas, linhas de título, subtítulos, notas, totais e linhas vazias.
- Detectar tabelas lado a lado, empilhadas e em posições irregulares.
- Tratar células mescladas sem confundir títulos com cabeçalhos.
- Preservar células e blocos fora das regiões reconhecidas.
- Detectar cabeçalhos duplicados e estruturas ambíguas.

### Camada D — Classificação semântica e compatibilidade

Comparar tabelas usando um conjunto de evidências:

- nomes de colunas normalizados;
- posição e estrutura dos cabeçalhos;
- tipos e padrões dos valores;
- unidades e formatos numéricos;
- contexto da região e da aba;
- sinais de registros individuais, totais, médias e indicadores;
- fórmulas e relações entre campos, quando disponíveis;
- evidências de entidade/tipo de registro, quando a taxonomia da EGT for definida.

Cabeçalhos iguais não significam necessariamente que duas tabelas representam o mesmo tipo de registro. Totais, médias, resumos e registros individuais não devem ser misturados automaticamente.

## 4. Política de decisão

- **Compatibilidade confirmada:** consolidar colunas equivalentes, mesmo que estejam em posições diferentes; acrescentar colunas exclusivas; preencher ausências com valores nulos/vazios, nunca zero artificial.
- **Compatibilidade provável, mas incompleta:** preservar os blocos e apresentar sugestão para revisão; não fazer união sem evidência suficiente.
- **Incompatibilidade:** manter estruturas separadas.
- **Desconhecido ou ambíguo:** importar e preservar em colunas/blocos genéricos, com aviso. Nunca bloquear toda a importação apenas por não reconhecer o conteúdo.

Não unir registros somente porque compartilham nome de obra, código ou outro valor sem uma chave de relacionamento confiável.

## 5. Modelo de saída da análise

O resultado da varredura deve conter, quando aplicável:

- abas analisadas;
- abas com conteúdo;
- abas vazias;
- regiões/blocos detectados;
- tabelas reconhecidas;
- tabelas consolidadas;
- colunas finais e equivalências utilizadas;
- valores/células identificados;
- conteúdo não classificado e preservado;
- fórmulas e células mescladas detectadas;
- conteúdo visual não processado ou não suportado;
- avisos e motivos de baixa confiança;
- referências de origem para rastreabilidade.

Os números exibidos precisam ter definições consistentes. Não contar automaticamente toda célula dentro do retângulo de uma tabela como valor identificado: títulos, células vazias, fórmulas e células mescladas precisam de tratamento próprio.

## 6. Interface de confirmação

Antes de importar, apresentar um resumo simples e compreensível:

- quantidade de abas analisadas e quantidade com dados;
- quantidade de tabelas/regiões encontradas;
- quantidade de tabelas que serão consolidadas;
- quantidade de colunas na estrutura resultante;
- quantidade de valores identificados;
- quantidade de conteúdo preservado sem classificação;
- quantidade de avisos;
- quantidade de células/áreas mescladas detectadas;
- indicação de relatórios, resumos e outros conteúdos mantidos separadamente.

A interface deve explicar o que será reunido e o que permanecerá separado, sem excesso de termos técnicos.

## 7. Taxonomia específica da EGT — etapa futura

A lista de tipos de dados de engenharia não será fechada agora. Quando o usuário fornecer os tipos de dados utilizados pela EGT, será criada uma taxonomia extensível com:

- entidades/objetos;
- propriedades/campos;
- unidades;
- sinônimos e variações de cabeçalho;
- tipos de registro;
- regras de compatibilidade;
- relações confiáveis entre registros.

Até essa etapa, o scanner será genérico e conservador, sem presumir o significado de campos desconhecidos.

## 8. Matriz mínima de testes

Criar arquivos de teste representativos, incluindo:

1. várias abas de engenharia e relatório no mesmo arquivo;
2. abas vazias e abas ocultas;
3. várias tabelas lado a lado, sem coluna vazia entre elas;
4. tabelas empilhadas e com tamanhos diferentes;
5. tabelas com cabeçalhos iguais em ordens diferentes;
6. cabeçalhos semelhantes, mas semanticamente distintos;
7. tabelas com registros individuais e linhas de total/média;
8. relatórios com texto, fórmulas, subtotais e gráficos;
9. títulos, células mescladas e linhas/colunas ocultas;
10. dados sem cabeçalho e conteúdo isolado;
11. colunas exclusivas e campos ausentes;
12. unidades diferentes ou incompatíveis;
13. conteúdo não reconhecido que deve ser preservado;
14. rastreabilidade correta até a aba e célula de origem.

### Critérios de aceitação

- Nenhum conteúdo legível é descartado silenciosamente.
- Nenhuma tabela semanticamente incompatível é consolidada automaticamente.
- Colunas equivalentes podem ser reunidas mesmo em posições diferentes.
- Colunas exclusivas são preservadas e campos ausentes ficam vazios/nulos.
- Conteúdo não classificado continua importável.
- A prévia explica claramente a decisão do scanner.
- Testes automatizados cobrem os cenários acima e o fluxo legado continua funcionando.

## 9. Sequência sugerida de desenvolvimento

1. Formalizar o inventário e o modelo de saída do scanner.
2. Implementar varredura completa do arquivo e das abas.
3. Implementar detecção de regiões e preservação de conteúdo residual.
4. Implementar classificação estrutural e avaliação de compatibilidade.
5. Implementar consolidação conservadora e rastreabilidade.
6. Implementar resumo/prévia de importação.
7. Expandir testes sintéticos e validar com planilhas reais fornecidas pelo usuário.
8. Incorporar posteriormente a taxonomia específica da EGT.

## 10. Limites deste plano

Este documento registra a direção aprovada para planejamento. Não autoriza alterar o design visual, escolher novas cores, modificar a branch de design, fazer merge na `main`, nem substituir executáveis. A implementação deve ocorrer nesta branch separada e manter os fluxos existentes.
