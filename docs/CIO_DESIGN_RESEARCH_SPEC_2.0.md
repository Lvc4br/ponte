# CIO — Pesquisa e especificação de design 2.0

**Estado:** proposta de direção e arquitetura UX; ainda não aprovada para implementação visual.  
**Escopo:** CIO Desktop / catálogo independente de tabelas técnicas de engenharia.  
**Branch de trabalho:** `feature/cio-visual-redesign`.

> Esta especificação substitui a direção visual simplificada da primeira versão. A primeira rodada de tema e shell não deve ser tratada como redesign concluído nem como referência visual final.

## 1. Diagnóstico honesto da versão atual

A leitura do código da branch confirma problemas estruturais que explicam por que os ajustes anteriores não resolveram a experiência:

- A navegação principal é criada com `sidebar.setFixedWidth(202)`: não existe modo compacto, recolhido ou adaptação real à largura disponível.
- Os botões de navegação não recebem ícones gráficos; o controle de tema usa caracteres Unicode (sol/lua), cuja aparência depende da fonte.
- O tema está concentrado em folhas de estilo, mas o comportamento de componentes e estados não está formalizado como um sistema completo de aparência.
- O painel de filtros da Análise tem altura fixa de 292 px. Ao abrir, disputa altura com a área de resultados; ao fechar, some o editor, mas a interface não resolve por completo a visibilidade do recorte aplicado, a descoberta dos filtros ativos e o espaço útil da grade.
- O Catálogo tem uma segunda navegação própria, uma lista de tabelas limitada a 165–205 px, além da sidebar global. A hierarquia entre módulos, lista de tabelas, comandos e grade ainda não está bem resolvida.
- A grade é o centro do produto, mas a interface ainda se comporta como uma composição de widgets e botões, não como uma estação de trabalho técnica integrada.

Esses pontos devem ser corrigidos na arquitetura de interação, não disfarçados com novas cores ou margens.

## 2. Pesquisa externa e referências

A pesquisa não procura copiar outro produto. Ela identifica padrões maduros que resolvem problemas semelhantes.

### 2.1 Autodesk Vault — gestão técnica e dados CAD

Referência: https://www.autodesk.com/solutions/engineering-data-management  
Referência de personalização de visualização: https://help.autodesk.com/cloudhelp/2017/ENU/Vault-General/files/GUID-D5AE6CDC-50FA-47A4-84D0-CA0A54C4E6D6.htm  
Referência de temas e ícones: https://ttlwebassets.tatatechnologies.com/app/uploads/2022/10/23100513/vault-2023-whats-new-presentation-technical-details-en.pdf

Padrões a aproveitar:
- dados técnicos organizados por propriedades e metadados;
- visualização em grade configurável, seleção de campos e filtros personalizados;
- tema claro/escuro aplicado ao conjunto da interface, incluindo ícones, painéis e diálogos;
- ícones redesenhados para manter legibilidade e acessibilidade em ambos os temas.

Aplicação ao CIO: tratar a tabela como ativo técnico com estrutura, propriedades, colunas, relações e ações claras. A grade deve oferecer densidade e personalização sem perder previsibilidade.

### 2.2 Bentley ProjectWise — busca e navegação de informação de engenharia

Referências:
- https://docs.bentley.com/LiveContent/web/Bentley%20Infrastructure%20Cloud-vlatest/Help/en/topics/help/landing_page/project-search.html
- https://docs.bentley.com/LiveContent/web/ProjectWise%20Explorer-v2026/Help/en/topics/nPWE-help/c_npwe_modifying_settings.html
- https://docs.bentley.com/LiveContent/web/ProjectWise%20Explorer-v2026/ReadMe/en/topics/nPWE_readme/c_npwe_new_in_august_2026.html

Padrões a aproveitar:
- busca global clara, com escopo e filtros contextuais;
- resultados em tabela compacta, com metadados e ações no contexto;
- navegação que pode ser personalizada e painéis que podem ser mostrados/ocultados;
- favoritos, pesquisas recorrentes e continuidade de contexto;
- tema e visibilidade de painéis tratados como preferências da aplicação.

Aplicação ao CIO: reduzir a dependência de navegar manualmente por listas; tornar pesquisa e filtros o caminho principal para encontrar tabelas e registros.

### 2.3 Sistemas de design de aplicações corporativas

Referências:
- Cloudscape App Layout: https://cloudscape.design/components/app-layout/
- Padrões de tabelas densas: https://137foundry.com/articles/ux-patterns-data-tables-web-applications
- Enterprise Design System: https://uxhawk.com/projects/enterprise-design-system/

Padrões a aproveitar:
- navegação lateral recolhível, com estado expandido/compacto;
- drawers e painéis auxiliares que não obrigam a empilhar grandes blocos acima da grade;
- contratos consistentes de navegação, foco, estados, mensagens, tabelas e filtros;
- estado de filtros aplicado visível, removível e acompanhado de contagem;
- densidade de tabela ajustável, colunas configuráveis, ordenação explícita e paginação/virtualização quando necessária.

## 3. Identidade EGT: o que está verificado

Fontes institucionais:
- Site oficial: https://www.egtengenharia.com.br/
- Página institucional: https://www.egtengenharia.com.br/a-empresa/
- LinkedIn institucional: https://br.linkedin.com/company/egt-engenharia
- Referência documental com aplicação do logotipo: https://revistaoe.com.br/wp-content/uploads/2019/11/OE_577_arte1_Digital.pdf

Elementos confirmados nas fontes:
- assinatura institucional: **“Boas ideias: resultados concretos.”**
- atuação em estruturas, geotecnia e tecnologia, incluindo metrôs, túneis, pontes, portos, obras hidráulicas, industriais, edificações, fundações e recuperação/reforço estrutural;
- valores declarados: rigor, excelência, criatividade, economia, exequibilidade, prazo, seriedade, responsabilidade, transparência e confiança;
- certificação ISO 9001:2015 informada no site institucional;
- material público apresenta o símbolo EGT em azul e preto, associado ao nome “EGT engenharia”.

### Implicações visuais

O CIO deve transmitir precisão, confiabilidade, domínio técnico e sobriedade. A marca não deve ser transformada em um dashboard genérico de startup nem em uma imitação de software CAD.

Direção proposta:
- azul institucional como cor de ação e orientação, apoiado por neutros técnicos;
- preto/grafite e branco como estrutura de contraste, sem usar preto puro em grandes superfícies;
- cores semânticas restritas a sucesso, atenção, erro e informação;
- identidade EGT presente com discrição no shell, sem competir com os dados;
- manter o logotipo como ativo original, sem redesenhar o símbolo por aproximação.

**Limite de evidência:** o material público consultado confirma o símbolo azul/preto, mas não constitui um manual completo de marca. Os códigos exatos de cor, tipografia corporativa e regras de aplicação ainda precisam ser validados com um arquivo oficial de logo ou material institucional de alta resolução. Não declarar códigos RGB como “cores oficiais” sem essa validação.

## 4. Conceito de produto

**CIO — Catálogo de Informação de Engenharia** (nome de trabalho; não altera a marca institucional).

Uma estação de trabalho local para consultar, manter, relacionar, importar, analisar e emitir relatórios a partir de tabelas técnicas. A informação e a grade são protagonistas.

Princípios:
1. Encontrar antes de navegar: busca e filtros são centrais.
2. Dados antes de decoração: área útil máxima para a grade.
3. Contexto sempre visível: tabela selecionada, quantidade de registros, filtros ativos e estado de edição nunca ficam implícitos.
4. Complexidade sob demanda: ações avançadas não ocupam a tela permanentemente.
5. Consistência entre módulos: mesmo comportamento de botões, menus, ícones, mensagens, foco e temas.
6. Desktop real: teclado, mouse, janelas redimensionáveis, múltiplas resoluções e PCs modestos.
7. Offline-first: fontes, ícones e temas locais; nenhuma dependência de internet para a interface.

## 5. Arquitetura de navegação proposta

### 5.1 Sidebar adaptável

A sidebar atual fixa de 202 px deve ser substituída por três estados:

- **Expandida:** 208–224 px; ícone + rótulo + estado ativo.
- **Compacta:** 60–68 px; apenas ícones, com tooltip, nome acessível e foco por teclado.
- **Recolhida:** 0 px; acionada por botão no cabeçalho, com botão persistente para reabrir.

Regras:
- botão de recolher/expandir sempre visível;
- estado salvo localmente em preferências;
- em largura menor, iniciar compacta ou recolhida conforme espaço disponível;
- transição curta e discreta, sem animação contínua;
- não fixar a largura expandida como única opção;
- ícones de traço consistentes, 18–20 px, com área clicável de pelo menos 36 px;
- item ativo identificado por fundo, indicador lateral e texto/ícone — não apenas pela cor.

Navegação principal:
- Tabelas de engenharia — ícone de tabela/grade;
- Importar dados — ícone de entrada/importação;
- Análise de engenharia — ícone de gráfico/consulta;
- Relatórios — ícone de documento/relatório.

Preferências e ações globais ficam no rodapé da sidebar ou no menu de aplicação, sem competir com os módulos.

### 5.2 Cabeçalho de conteúdo

Uma única faixa superior consistente:
- breadcrumb curto;
- título e descrição objetiva da tela;
- busca contextual quando fizer sentido;
- ações principais à direita;
- controle de tema e preferências no mesmo local em todas as telas.

Evitar duplicar título, breadcrumb e subtítulo com a mesma informação.

### 5.3 Catálogo: hierarquia em duas áreas

O Catálogo terá uma navegação interna própria, visualmente subordinada à navegação global:
- lista de tabelas à esquerda, recolhível e redimensionável;
- área de trabalho à direita com nome da tabela, metadados, comandos e grade;
- largura mínima da lista e comportamento em janela pequena definidos por teste, não por valor fixo arbitrário;
- permitir ocultar a lista para maximizar a grade e reabri-la sem perder seleção.

## 6. Sistema de ícones

Não usar emojis nem caracteres Unicode como ícones permanentes.

Criar uma biblioteca local e consistente, preferencialmente SVG monocromático com traço uniforme e dimensões 16, 18 e 20 px. Se a cadeia de empacotamento Qt exigir, gerar PNGs locais em escalas 1x/2x a partir dos mesmos vetores.

Famílias necessárias:
- navegação: tabela, importar, análise, relatório;
- ações: adicionar, editar, excluir, salvar, desfazer, atualizar, copiar, exportar;
- pesquisa/filtro: lupa, funil, limpar, ordenar, colunas;
- interface: recolher/expandir, menu, configurações, tema claro, tema escuro, sistema;
- estados: sucesso, aviso, erro, informação, carregando;
- dados: número, texto, decimal, data, booleano, fórmula e relação.

Regras:
- ícone + rótulo em ações principais;
- ícone sozinho apenas em controles universalmente reconhecíveis, com tooltip, nome acessível e foco visível;
- mesma geometria nos dois temas;
- cor herdada de tokens semânticos, nunca embutida em cada arquivo de ícone;
- fallback textual quando um ícone não puder ser carregado.

## 7. Sistema completo de aparência claro/escuro

A alternância não é um botão que troca o fundo. É um contrato de aparência aplicado a toda a aplicação.

### 7.1 Modos
- Claro;
- Escuro;
- Sistema (seguir preferência do Windows, se detectável sem dependência externa).

A escolha deve ser persistida localmente. O modo Sistema deve ter fallback claro previsível quando o sistema não informar a preferência.

### 7.2 Tokens semânticos obrigatórios

Definir uma única fonte de verdade para:
- `window_bg`, `surface_1`, `surface_2`, `surface_raised`;
- `text_primary`, `text_secondary`, `text_disabled`, `text_inverse`;
- `border_subtle`, `border_default`, `border_strong`;
- `accent`, `accent_hover`, `accent_pressed`, `accent_subtle`;
- `selection_bg`, `selection_text`, `focus_ring`;
- `success`, `warning`, `danger`, `info` e suas superfícies;
- estados de input: normal, hover, foco, inválido, desabilitado;
- estados de tabela: cabeçalho, linha alternada, hover, seleção, edição, célula calculada;
- scrollbar, menu, tooltip, diálogo, separador e painel.

Não espalhar cores hexadecimais em widgets. Widgets devem consultar tokens.

### 7.3 Cobertura obrigatória
A troca de tema deve atualizar imediatamente:
- janela e shell;
- sidebar e ícones;
- cabeçalho e páginas;
- tabelas, cabeçalhos, seleção e menus de contexto;
- campos, combos, botões, caixas de seleção e foco;
- menus, tooltips, diálogos nativos/customizados;
- gráficos, legendas e indicadores;
- mensagens, estados vazios e estados de erro.

Evitar widgets que permaneçam com cores do tema anterior. Não depender de reiniciar a aplicação.

### 7.4 Critérios de qualidade
- contraste de texto e controles validado nos dois temas;
- não comunicar estado apenas por cor;
- foco de teclado claramente visível;
- seleção distinguível de hover;
- estados disabled ainda legíveis;
- ícones legíveis em superfícies claras e escuras;
- testes automatizados para todos os tokens e componentes principais;
- inspeção visual de todas as quatro telas em ambos os temas.

## 8. Redesenho dos filtros — resolver o problema inteiro

A correção anterior resolveu parte do esmagamento vertical, mas não o problema completo. O filtro não pode simplesmente desaparecer: o usuário precisa saber o que está filtrando, quantos resultados sobraram e como desfazer o recorte.

### 8.1 Nova composição

Barra de consulta permanente acima dos resultados:
- busca textual global;
- seletor de tabela/escopo, quando aplicável;
- filtros rápidos mais frequentes;
- botão **Filtros** com contador de critérios ativos;
- botão **Limpar** quando houver critérios ativos.

Logo abaixo, uma faixa persistente de filtros aplicados:
- chips removíveis individualmente;
- botão “Limpar todos”;
- resumo “Exibindo X de Y registros”;
- indicador de filtros ativos mesmo quando o editor avançado estiver fechado.

### 8.2 Editor avançado em painel lateral

Substituir o bloco de 292 px que cresce verticalmente por um painel lateral direito, com largura de referência 320–360 px e rolagem própria:
- abre pelo botão Filtros;
- não desloca a grade para baixo;
- mantém a grade na altura total disponível;
- organiza critérios em grupos;
- cada critério tem campo, operador e valor(es) compatíveis com o tipo de dado;
- ações Aplicar, Limpar e Fechar em posição previsível;
- contador e resumo de resultados atualizados após aplicação.

Em janelas largas, o painel ocupa uma coluna lateral e a grade usa o espaço restante. Em janelas estreitas, abre como diálogo/painel modal redimensionável para não esmagar a grade horizontalmente. A escolha do breakpoint deve ser validada em 1024×640, 1280×720 e 1440×900.

### 8.3 Regras de comportamento
- fechar o painel não remove nem oculta os filtros aplicados;
- cada filtro aplicado continua visível como chip;
- remover um chip atualiza os resultados;
- “Limpar todos” é uma ação única;
- busca textual pode aplicar com pequeno debounce; filtros numéricos e compostos usam Aplicar;
- valores mínimo/máximo inválidos mostram erro no próprio campo e não podem gerar exportação de resultados obsoletos;
- estado vazio distingue “a tabela não tem registros” de “nenhum registro corresponde aos filtros”;
- filtros permanecem ao alternar entre painel aberto/fechado;
- preservar o escopo selecionado ao voltar de outra tela, quando tecnicamente seguro;
- exibir total original e total filtrado para evitar que o engenheiro confunda amostra com base completa.

### 8.4 Próxima evolução
Depois da versão básica validada, considerar salvar combinações nomeadas de filtros e disponibilizar filtros por coluna. Não implementar antes de validar a experiência central.

## 9. Especificação por módulo

### 9.1 Tabelas de engenharia — prioridade máxima

Objetivo: localizar e trabalhar com tabelas e registros com o mínimo de fricção.

Estrutura:
1. título e contexto da tabela selecionada;
2. barra de busca e ações frequentes;
3. navegador de tabelas recolhível;
4. grade ocupando a maior área da janela;
5. status discreto com quantidade, alterações e instrução de teclado.

Ações visíveis: Nova tabela, Nova linha, Colunas e Mais ações. Ações raras/destrutivas ficam em menu contextual. Renomear/excluir coluna, fórmulas, relações e backup não devem competir visualmente com adicionar linha e pesquisar.

A grade deve ter cabeçalhos legíveis, largura e alinhamento coerentes, seleção inequívoca, linhas alternadas discretas, indicador de edição, suporte a teclado e copiar/colar preservado. Campos numéricos ficam alinhados à direita quando apropriado. Não usar cartões de métricas grandes acima da grade.

### 9.2 Importar dados

Fluxo em etapas claramente distinguíveis:
1. selecionar arquivo;
2. pré-visualizar e mapear colunas;
3. validar estrutura e tipos;
4. confirmar destino;
5. concluir e apresentar resumo.

Não fingir que uma etapa existe se o código ainda não a suporta. O arquivo selecionado, formato, destino e erros devem ficar visíveis. Erros devem explicar como corrigir a planilha, não despejar exceções Python.

### 9.3 Análise de engenharia

Reutilizar a linguagem de filtros do Catálogo. A seleção de tabela e a busca ficam na barra superior. O painel lateral edita critérios; chips mostram o recorte aplicado. Resultados têm prioridade espacial. Indicadores resumidos ficam em uma faixa compacta e opcional, nunca desaparecem de forma que esconda informação importante sem substituto.

### 9.4 Relatórios

Separar configuração e resultado:
- escopo e filtros usados;
- seleção de campos;
- formato e opções disponíveis;
- prévia quando suportada;
- exportação e confirmação.

O relatório deve registrar o recorte utilizado para que o resultado seja interpretável. Não inventar indicadores ou gráficos.

## 10. Direção visual concreta

- linguagem de software técnico contemporâneo, sem exagero de cartões;
- azul de ação inspirado na identidade pública EGT, sujeito à validação do arquivo de marca;
- superfícies claras neutras no tema claro e grafite/azul profundo no tema escuro;
- tipografia nativa Segoe UI, hierarquia objetiva;
- escala de espaçamento 4/8/12/16/20/24;
- bordas finas, raio discreto, sombra mínima;
- tabela com densidade compacta e confortável configurável;
- ícones locais coerentes e estados completos;
- nada de gradientes decorativos, blur, transparência pesada ou animações constantes.

## 11. Compatibilidade, desempenho e acessibilidade

- manter PySide6/Qt e evitar frameworks visuais adicionais;
- assets locais; sem fontes, ícones ou imagens baixados em tempo de execução;
- preservar funcionamento offline;
- não criar um widget por célula para grandes tabelas;
- avaliar paginação/virtualização antes de aumentar volume de dados;
- testar escalas de tela do Windows (100%, 125%, 150%);
- testar teclado, Tab, Shift+Tab, Enter, Escape, setas e atalhos;
- tooltips para ícones sem rótulo;
- foco visível e alvos de interação adequados;
- não reduzir texto essencial para compensar falta de espaço.

## 12. Fases de trabalho e entregáveis

### Fase A — auditoria e inventário
- registrar capturas das quatro telas atuais em claro/escuro;
- mapear widgets, sinais, estados, diálogos e ações reais;
- identificar estilos locais que escapam do tema global;
- mapear quais filtros existem e seus tipos/validações;
- identificar dependências e riscos de empacotamento de ícones.

**Saída:** mapa de interface e lista priorizada de problemas com evidência.

### Fase B — arquitetura e protótipos
- prototipar shell expandido/compacto/recolhido;
- prototipar Catálogo em 1024×640 e 1440×900;
- prototipar filtro lateral e estado de chips;
- prototipar claro/escuro;
- validar hierarquia antes de alterar o código.

**Saída:** especificação visual por tela e estados.

### Fase C — design system implementável
- tokens completos;
- biblioteca local de ícones;
- componentes e estados;
- mecanismo de tema central;
- testes de cobertura visual.

**Saída:** fundação técnica reutilizável.

### Fase D — implementação por prioridade
1. shell e navegação adaptável;
2. Catálogo;
3. filtros e Análise;
4. Importação;
5. Relatórios e diálogos.

### Fase E — validação
- matriz de quatro telas × dois temas;
- dimensões 1024×640, 1280×720 e 1440×900;
- escala 100%, 125% e 150%;
- testes de teclado e foco;
- testes funcionais e suíte completa;
- medição de inicialização, responsividade e tamanho do pacote;
- inspeção em hardware modesto.

## 13. Critérios de aceite — sem atalhos

O redesign só será considerado concluído quando:
- sidebar puder expandir, compactar e recolher sem perder contexto;
- todos os módulos tiverem ícones consistentes, tooltips e rótulos;
- claro/escuro/sistema cobrirem todos os componentes e estados;
- nenhuma tela ficar visualmente inconsistente;
- filtros avançados não comprimirem verticalmente a grade;
- filtros aplicados continuarem visíveis e removíveis com o editor fechado;
- contagem total e filtrada estiver sempre clara;
- o Catálogo oferecer área útil real para a grade;
- os quatro módulos tiverem hierarquia e estados vazios/erro/sucesso definidos;
- teclado, acessibilidade básica, resoluções e escalas forem validados;
- todos os testes funcionais passarem;
- nenhuma alteração no banco ou no executável local de produção ocorrer sem autorização.

## 14. Decisões que ficam explicitamente em aberto

- códigos exatos da paleta institucional EGT, até obter manual/arquivo vetorial oficial;
- breakpoint definitivo entre painel lateral e diálogo de filtros;
- conjunto final de ícones e estratégia de empacotamento;
- se o modo Sistema será implementado já na primeira entrega;
- densidade padrão da grade após teste com engenheiros;
- persistência de preferências por usuário ou por máquina.

## 15. Fontes consultadas

- EGT Engenharia — página inicial: https://www.egtengenharia.com.br/
- EGT Engenharia — A Empresa: https://www.egtengenharia.com.br/a-empresa/
- EGT Engenharia — LinkedIn: https://br.linkedin.com/company/egt-engenharia
- Autodesk — Engineering Data Management: https://www.autodesk.com/solutions/engineering-data-management
- Autodesk Vault — Customize the View: https://help.autodesk.com/cloudhelp/2017/ENU/Vault-General/files/GUID-D5AE6CDC-50FA-47A4-84D0-CA0A54C4E6D6.htm
- Autodesk Vault — temas e ícones: https://ttlwebassets.tatatechnologies.com/app/uploads/2022/10/23100513/vault-2023-whats-new-presentation-technical-details-en.pdf
- Bentley ProjectWise — Project Search: https://docs.bentley.com/LiveContent/web/Bentley%20Infrastructure%20Cloud-vlatest/Help/en/topics/help/landing_page/project-search.html
- Bentley ProjectWise — personalização da interface: https://docs.bentley.com/LiveContent/web/ProjectWise%20Explorer-v2026/Help/en/topics/nPWE-help/c_npwe_modifying_settings.html
- Cloudscape — App Layout: https://cloudscape.design/components/app-layout/
- 137Foundry — Data Tables: https://137foundry.com/articles/ux-patterns-data-tables-web-applications
- UXHawk — Enterprise Design System: https://uxhawk.com/projects/enterprise-design-system/
