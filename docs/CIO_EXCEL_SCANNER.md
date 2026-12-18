# CIO — Scanner estrutural de tabelas Excel

## Objetivo

Adicionar reconhecimento estrutural ao fluxo de importação já existente do CIO. O scanner não cria uma nova tela, não substitui o banco local e não altera o propósito do produto: armazenar tabelas de engenharia.

## Implementação inicial

O núcleo está em `desktop_ui/app/src/lib/excel-table-scanner.ts` e é chamado pelo fluxo existente em `cio-import.tsx`.

Responsabilidades atuais:

- Detectar regiões tabulares por cabeçalhos e continuidade dos registros.
- Tolerar linhas vazias internas.
- Reconhecer cabeçalhos repetidos sem separador como continuação.
- Tratar cabeçalho igual após linha vazia como nova região candidata.
- Separar tabelas lado a lado quando há ao menos uma coluna completamente vazia entre elas ou quando cabeçalhos-âncora repetidos (`Código`, `ID`, `Obra`, `Elemento`) permitem dividir a região com evidência de registros em ambos os lados.
- Normalizar acentos, caixa e pontuação dos cabeçalhos.
- Aplicar um dicionário inicial e restrito de abreviações técnicas, como `Larg.` → `Largura`.
- Alinhar campos equivalentes mesmo quando a ordem das colunas muda, inclusive cabeçalhos técnicos como `EM`, `AF` e `PAP` quando repetidos exatamente.
- Preservar colunas exclusivas com `null`, nunca com zero.
- Bloquear a consolidação quando há apenas um campo em comum, unidades diferentes ou cabeçalhos ambíguos.
- Interpretar unidades declaradas entre parênteses ou como sufixo separado (`Vão (m)`, `Vão m`, `Largura cm`), sem converter valores.
- Manter a referência da tabela e da linha de origem no resultado intermediário e persistir essa origem em metadados internos por registro, ocultos na grade de dados.
- Inventariar células não vazias fora das regiões reconhecidas e bloquear a importação quando não houver destino de preservação.
- Sinalizar células preenchidas fora das colunas identificadas para impedir descarte silencioso.

## Proteções no fluxo existente

A tela e o fluxo de confirmação existentes foram mantidos. O scanner é executado antes da preparação dos registros para o banco.

A importação é interrompida sem gravar dados quando:

- Há região tabular ambígua.
- Existem linhas dentro da região detectada que não puderam ser classificadas.
- São encontradas tabelas incompatíveis que exigiriam uma união insegura.
- O arquivo contém fórmulas, pois o modelo atual de registros do CIO ainda não preserva simultaneamente a expressão da fórmula e seu resultado armazenado.

## Testes

Foi adicionado o workflow `.github/workflows/cio-excel-scanner.yml`. A execução 18 no GitHub Actions concluiu com sucesso em Windows e Node 26.14.0: os 24 testes passaram, o TypeScript foi verificado e o build Vite foi concluído.

Os testes de integração também exercitam arquivos XLSX gerados em memória, incluindo células vazias, fórmulas, resultados armazenados e mesclagens.

Executar localmente em `desktop_ui/app`:

```powershell
npm run test:scanner
npm run build
```

A suíte inicial contém 24 cenários: (20 de comportamento do detector/consolidador e 4 de leitura XLSX real em memória). tabela simples, linha vazia interna, cabeçalho repetido, colunas em ordem diferente, abreviação aprovada, coluna exclusiva, campo compartilhado insuficiente, cabeçalhos de uma letra, tabelas lado a lado, cabeçalho repetido após separador e unidades divergentes (com e sem parênteses, incluindo m² versus m), conteúdo não tabular fora da tabela, células extras fora do cabeçalho, tabelas adjacentes sem coluna separadora e preservação de registros idênticos.

## Limitações conhecidas desta primeira entrega

- A pontuação e os estados são heurísticos; ainda não foram calibrados com arquivos reais de referência da EGT.
- A separação sem coluna vazia depende de cabeçalhos-âncora repetidos (`Código`, `ID`, `Obra`, `Elemento`) e não resolve todos os layouts lado a lado.
- Cabeçalhos multiníveis são lidos pela linha de campos identificada, mas sua hierarquia ainda não é preservada no modelo atual.
- Fórmulas são bloqueadas no fluxo de importação para evitar perda da expressão original; há testes de leitura para confirmar que o leitor identifica a fórmula e seu resultado armazenado.
- A lista de abreviações é deliberadamente conservadora e precisa ser validada com exemplos reais.
- A detecção não certifica a correção técnica dos dados de engenharia.

Nenhuma taxa de precisão de produção deve ser declarada antes de executar a suíte com arquivos reais de referência, incluindo casos difíceis e resultados esperados definidos previamente.

## Próximas etapas

1. Executar a suíte automatizada e o build completo no ambiente do CIO.
2. Testar arquivos reais anonimizados e comparar cada região detectada com a classificação esperada.
3. Expandir o dicionário somente com equivalências aprovadas.
4. Implementar preservação de fórmulas e cabeçalhos multiníveis antes de liberar esses casos.
5. Medir tempo e memória com arquivos representativos dos computadores da EGT.
