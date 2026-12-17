# CIO — Plano de design visual e experiência de uso

**Status:** especificação de direção aprovada para orientar a implementação  
**Versão:** 1.0  
**Base técnica:** `feature/cio-independent-catalog`  
**Branch de trabalho visual:** `feature/cio-visual-redesign`

## 1. Objetivo

Redesenhar integralmente a experiência visual do CIO como uma aplicação desktop técnica para consulta, organização, edição, análise e emissão de relatórios a partir de tabelas de engenharia.

O redesign deve produzir uma mudança perceptível na interface, não apenas ajustes isolados de espaçamento. Ao mesmo tempo, deve preservar os fluxos existentes, o modelo de dados independente de projetos e a compatibilidade com computadores modestos.

## 2. Posicionamento do produto

**Conceito:** engenharia técnica — precisão, clareza, consistência e eficiência.

O CIO não deve parecer:
- um formulário administrativo antigo;
- uma planilha com botões improvisados;
- um dashboard genérico de indicadores;
- uma aplicação web pesada transplantada para desktop.

Deve parecer uma ferramenta profissional de trabalho técnico, com a tabela e os dados como protagonistas.

## 3. Escopo funcional da interface

O shell ativo em `app/application.py` instancia `PonteMainWindow` de `app/ui/ponte_shell.py`. A navegação CIO atualmente expõe quatro módulos:

1. **Tabelas de engenharia** — catálogo, pesquisa, edição de registros, colunas e ações de tabela.
2. **Importar dados** — seleção de arquivo, área de arrastar/soltar, gerenciamento de tabelas e fluxo de importação disponível.
3. **Análise de engenharia** — seleção da tabela, filtros avançados, resultados e indicadores.
4. **Relatórios** — escopo, campos, tipo de gráfico e exportações disponíveis.

A tela inicial atual é `Importar dados`. A proposta é iniciar em **Tabelas de engenharia**, por ser o centro de gravidade do CIO. A alteração deverá ser validada funcionalmente.

Não criar telas ou funcionalidades fictícias para preencher espaço. Estados ainda não implementados devem ser apresentados honestamente, sem parecer controles concluídos.

## 4. Direção visual

### 4.1 Linguagem

- Profissional, técnica e discreta.
- Densidade compacta, sem sacrificar legibilidade.
- Hierarquia clara entre navegação, contexto, conteúdo e ações.
- Superfícies planas, bordas discretas e sombras mínimas ou inexistentes.
- Sem animações decorativas, fundos ilustrados ou dependência de recursos online.
- Ícones consistentes; não usar caracteres Unicode aleatórios como substitutos permanentes de ícones.

### 4.2 Paleta de referência

A paleta atual em `app/ui/theme.py` é uma base válida. A primeira implementação deve consolidar e nomear os tokens, não trocar cores arbitrariamente.

A paleta institucional EGT aprovada como referência é `#1274B7`, `#FFFFFF`, `#1E2029`, `#4B9ED4`, `#35C9E0` e `#155278`. Neutros e estados semânticos podem ser derivados para compor superfícies, bordas e mensagens.

| Token | Claro | Escuro |
|---|---|---|
| Fundo da janela | `#F4F8FB` | `#1E2029` |
| Superfície | `#FFFFFF` | `#272D38` |
| Superfície secundária | `#F1F6FA` | `#303946` |
| Navegação | `#155278` | `#171B23` |
| Texto principal | `#1E2029` | `#FFFFFF` |
| Texto secundário | `#536273` | `#C8D4DF` |
| Borda | `#D4E0E9` | `#414B58` |
| Ação primária | `#1274B7` + texto branco | `#35C9E0` + texto grafite |
| Realce secundário | `#4B9ED4` | `#4B9ED4` |
| Seleção | `#DCEEF8` | `#155278` |

Contraste WCAG calculado para as combinações principais: texto grafite/branco **16,23:1**; branco/azul institucional `#1274B7` **4,99:1**; grafite/ciano `#35C9E0` **8,18:1**; grafite/azul claro `#4B9ED4` **5,52:1**; branco/azul profundo `#155278` **8,37:1**. Não usar texto branco sobre `#4B9ED4` (2,94:1) ou `#35C9E0` (1,98:1) em tamanhos comuns.

Estados de sucesso, alerta e erro recebem cores semânticas próprias, com contraste suficiente e sem depender somente da cor para comunicar o estado.

Estados de sucesso, alerta, erro e informação devem receber cores semânticas próprias, com contraste suficiente e sem depender somente da cor para comunicar o estado.

### 4.3 Tipografia

- Fonte padrão: Segoe UI, com fallback nativo do sistema.
- Texto de interface: referência de 9–10 pt.
- Títulos de página: 17–19 pt, peso semibold/bold.
- Títulos de seção: 11–13 pt.
- Metadados e rótulos auxiliares: 8–9 pt, sem reduzir textos essenciais a tamanhos ilegíveis.
- Valores numéricos e unidades devem manter alinhamento e leitura consistentes.

### 4.4 Espaçamento e geometria

Adotar escala baseada em múltiplos de 4 px: 4, 8, 12, 16, 20 e 24 px.

- Sidebar: alvo inicial entre 190 e 205 px, sujeito a teste.
- Cabeçalho: compacto, com breadcrumb/contexto, título e ações pertinentes.
- Conteúdo: margens entre 16 e 24 px conforme a resolução.
- Botões: altura de referência 32–36 px; ação principal visualmente distinta.
- Campos: altura de referência 30–34 px.
- Linhas de tabela: alvo inicial 28–32 px.
- Evitar cartões aninhados e margens grandes que reduzam a área útil.

## 5. Arquitetura de navegação e shell

### Estrutura

1. **Barra lateral persistente:** identidade CIO, quatro módulos, estado ativo e versão.
2. **Cabeçalho de conteúdo:** breadcrumb, título da página e ações contextuais.
3. **Área de trabalho:** conteúdo do módulo, com rolagem apenas onde necessária.

### Regras

- Destacar claramente o módulo ativo.
- Não usar a marca EGT como se fosse um logotipo oficial. Até receber arquivo oficial, usar wordmark tipográfico CIO e identificação textual EGT Engenharia.
- Remover da experiência cotidiana qualquer placeholder como “LOGOTIPO OFICIAL NÃO CONFIGURADO”.
- Preservar a alternância claro/escuro e a preferência persistida.
- Reavaliar a largura fixa da sidebar e o mínimo atual de janela (1120 × 720).
- Alvo de validação: 1024 × 640 e 1280 × 720, além de 1440 × 900. Esses são alvos de teste, não uma promessa de compatibilidade antes da validação.
- A tela inicial proposta é Tabelas de engenharia.

## 6. Padrões de componentes

### Botões
- Primário: uma ação principal por região.
- Secundário: ações auxiliares e navegação contextual.
- Destrutivo: cor semântica discreta, texto explícito e confirmação.
- Estados hover, pressed, disabled e focus-visible consistentes.

### Campos e filtros
- Rótulos persistentes; placeholder não substitui rótulo.
- Foco claramente visível.
- Validação próxima ao campo, com explicação e orientação de correção.
- Filtros avançados recolhíveis e sem sobreposição com resultados.
- Ações Aplicar/Limpar com hierarquia visual inequívoca.

### Tabelas
- Cabeçalho legível e visualmente separado.
- Zebra sutil, seleção evidente e linhas sem excesso de grade.
- Alinhamento adequado: texto à esquerda, números à direita quando aplicável.
- Preservar edição, navegação por teclado, copiar/colar e seleção existentes.
- Ações de linha não devem competir com os dados.
- Não carregar grandes conjuntos integralmente apenas para produzir efeito visual.

### Painéis e diálogos
- Um nível claro de superfície; evitar cartões dentro de cartões.
- Títulos, descrições, conteúdo e ações com ordem consistente.
- Confirmações destrutivas com consequência explícita.
- Diálogos redimensionáveis quando o conteúdo exigir.

### Mensagens
- Usuário recebe linguagem simples: o que aconteceu, impacto e próximo passo.
- Detalhes técnicos, stack traces e caminhos internos ficam nos logs de suporte.
- Não esconder erros reais nem declarar sucesso antes da conclusão.

## 7. Diretrizes por módulo

### 7.1 Tabelas de engenharia — prioridade máxima

É a principal área de trabalho do CIO.

- Dar protagonismo à grade de dados.
- Tornar pesquisa e ações frequentes fáceis de encontrar.
- Organizar lista de tabelas, título/metadados da tabela e comandos sem desperdício de espaço.
- Separar ações comuns das ações avançadas/destrutivas.
- Melhorar legibilidade de colunas, unidades, classificações e estado de edição.
- Manter a grade funcional em janelas menores.

### 7.2 Importar dados

- Área de seleção/arrastar arquivo clara, mas sem ocupar a maior parte da tela permanentemente.
- Mostrar formatos realmente suportados.
- Exibir nome, tamanho e informações do arquivo selecionado.
- Diferenciar claramente pré-visualização, validação e gravação.
- Não apresentar etapas ainda não implementadas como se estivessem disponíveis.
- Explicar erros de cabeçalho, formato e conteúdo de modo acionável.

### 7.3 Análise de engenharia

- Seleção da tabela e controles de filtro no topo.
- Filtros avançados em painel recolhível, preservando a correção de geometria já obtida.
- Resultados em área principal ampla.
- Resumo/indicadores em região secundária, sem competir com a tabela.
- Estados vazios e ausência de campos numéricos tratados explicitamente.

### 7.4 Relatórios

- Escopo dos dados selecionados sempre visível.
- Campos e opções agrupados em formulário compacto.
- Formatos de exportação apresentados com linguagem consistente.
- Prévia/resultado e confirmação de exportação com hierarquia clara.
- Não inventar métricas nem gráficos quando os dados não sustentarem a visualização.

## 8. Desempenho e compatibilidade

- Continuar usando PySide6 e Qt Style Sheets; não introduzir framework visual pesado.
- Não adicionar dependências externas apenas para ícones, animações ou efeitos.
- Evitar transparências, blur, sombras extensas e animações contínuas.
- Reutilizar componentes e estilos compartilhados.
- Não redesenhar a grade com milhares de widgets individuais.
- Preservar inicialização local e funcionamento sem internet.
- Medir tamanho do executável e tempo de abertura após as alterações.
- Testar em hardware modesto e em resoluções menores antes de aprovar.

## 9. Inventário técnico inicial

| Arquivo | Papel observado | Diretriz |
|---|---|---|
| `app/ui/ponte_shell.py` | Shell ativo e construção dos quatro módulos CIO | Principal alvo de redesign |
| `app/ui/theme.py` | Tema claro/escuro compartilhado | Consolidar tokens e estados |
| `app/ui/catalog_grid.py` | Grade e página do catálogo | Prioridade visual e funcional |
| `app/application.py` | Ponto de entrada que instancia `PonteMainWindow` | Preservar fluxo de inicialização |
| `app/ui/main_window.py` | Janela legada com stylesheet próprio | Não redesenhar até comprovar uso no CIO |
| `app/ui/spreadsheet_window.py` | Workspace legado com stylesheet próprio | Não redesenhar até comprovar uso no CIO |
| `app/ui/workspace_dialog.py` | Diálogo legado de workspace | Não redesenhar até comprovar uso no CIO |

A especificação antiga `docs/INTERFACE_TRES_COLUNAS.md` descreve um workspace PONTE com filtros laterais, painel de propriedades e documentos vinculados. Não deve ser aplicada integralmente ao CIO, pois seu escopo é diferente. Reaproveitar somente princípios que façam sentido para o catálogo técnico independente.

## 10. Fases de implementação

### Fase 0 — Auditoria (em andamento)
- [x] Identificar ponto de entrada e shell ativo.
- [x] Identificar os quatro módulos expostos.
- [x] Identificar tema global e estilos locais legados.
- [x] Registrar dimensões atuais da janela e sidebar.
- [ ] Inventariar estados, diálogos, componentes e capturas de referência.
- [ ] Registrar problemas visuais por módulo.

### Fase 1 — Design system
- Consolidar tokens claro/escuro.
- Padronizar tipografia, espaçamento, bordas, campos, botões, tabelas e mensagens.
- Eliminar regras duplicadas e estilos contraditórios.
- Criar testes de tema e estados dos componentes.

### Fase 2 — Shell
- Redesenhar sidebar, cabeçalho, título e área de conteúdo.
- Ajustar adaptação a resoluções menores.
- Remover placeholder de logotipo.
- Definir Tabelas de engenharia como tela inicial.
- Validar navegação e preferência de tema.

### Fase 3 — Catálogo
- Redesenhar lista/seleção de tabelas, toolbar e grade.
- Melhorar densidade, alinhamento e estados de edição.
- Validar teclado, copiar/colar, pesquisa e persistência.

### Fase 4 — Importação e análise
- Redesenhar fluxo de importação e seus estados reais.
- Refinar filtros avançados, resultados e indicadores.
- Validar erros, estados vazios e tabelas extensas.

### Fase 5 — Relatórios e diálogos
- Padronizar formulários, exportação, confirmações e mensagens.
- Conferir consistência entre todos os módulos.

### Fase 6 — Qualidade e release candidate
- Executar suíte completa de testes.
- Fazer inspeção visual em resoluções-alvo.
- Medir tempo de inicialização, responsividade e tamanho do executável.
- Validar com dados de cópia, nunca com o banco original.
- Comparar capturas antes/depois e registrar problemas restantes.

## 11. Critérios de aceite

- [ ] Redesign perceptível em todas as quatro telas.
- [ ] Nenhuma tela ativa mantém aparência destoante.
- [ ] Claro e escuro apresentam contraste e hierarquia adequados.
- [ ] Navegação e ações são consistentes.
- [ ] Grade permanece legível e funcional.
- [ ] Filtros não se sobrepõem aos resultados.
- [ ] Importação comunica corretamente cada estado.
- [ ] Mensagens para engenheiros são claras e não técnicas.
- [ ] Logs de suporte preservam detalhes técnicos.
- [ ] Nenhuma funcionalidade ou dado é perdido.
- [ ] Testes automatizados aprovados.
- [ ] Responsividade e desempenho aprovados em hardware modesto.
- [ ] Tamanho do executável permanece dentro da meta acordada.

## 12. Limites de mudança

- Esta branch não altera o esquema SQLite nem executa migrações.
- Não remover funcionalidades sem auditoria e aprovação.
- Não adicionar logotipo EGT sem arquivo oficial fornecido.
- Não introduzir novas métricas, cálculos de engenharia ou promessas de validação estrutural.
- Não alterar o executável nem o banco local de produção.
- A PR #22 permanece separada; esta branch é uma frente visual empilhada sobre a arquitetura independente.
