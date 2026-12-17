# Plano de testes — Importador inteligente do CIO

## Objetivo

Garantir que planilhas com múltiplas tabelas sejam detectadas e consolidadas em uma única grade, sem deslocar valores, inventar zeros, misturar registros ou descartar a origem.

## Camadas de teste

| Camada | O que valida | Critério de aprovação |
|---|---|---|
| 1. Unitária | Normalização de cabeçalhos, mapeamento de colunas, valores vazios e sugestões | Resultado determinístico para cada entrada |
| 2. Detecção | Tabelas lado a lado, empilhadas e em abas diferentes | Cada bloco válido é detectado uma vez |
| 3. Integração | Detecção seguida de consolidação | Uma tabela final, com união de colunas e linhas preservadas |
| 4. Integridade | Nulos, zeros, duplicidades, origem e quantidade de registros | Nenhum dado é silenciosamente perdido ou alterado |
| 5. Segurança | Cabeçalhos parecidos, estruturas ambíguas e planilhas sem evidência | Não unir por aproximação nem importar quando não houver confiança |
| 6. Regressão | Importação CSV legada, grade, filtros, salvar e reabrir | Fluxos existentes continuam funcionando |
| 7. Aceitação | Arquivos reais da engenharia e uso no desktop | Prévia correta e confirmação explícita antes de gravar |

## Situações cobertas no primeiro conjunto automatizado

- Cabeçalhos iguais com caixa, acentuação e espaçamento diferentes.
- Colunas em ordem diferente entre tabelas.
- Colunas exclusivas em uma das tabelas.
- Campos ausentes representados por `null`.
- Valor numérico zero preservado como zero.
- Registros com a mesma obra mantidos separados.
- Cabeçalhos parecidos sugeridos para revisão, sem união automática.
- Cabeçalhos duplicados sinalizados.
- Duas tabelas lado a lado com coluna separadora vazia.
- Duas tabelas empilhadas na mesma aba.
- Tabelas em abas diferentes.
- Planilha vazia ou sem evidência suficiente.
- Rastreamento da aba e do bloco de origem.

## Situações adicionais obrigatórias antes de liberar

1. Tabela com apenas duas colunas e cabeçalhos genéricos.
2. Tabelas lado a lado sem coluna vazia entre elas.
3. Cabeçalhos mesclados e células mescladas.
4. Linhas de título, subtítulo, unidade e observação antes/depois da tabela.
5. Linhas totalmente vazias no meio dos dados.
6. Colunas vazias no meio de uma tabela.
7. Cabeçalhos repetidos na mesma tabela.
8. Cabeçalhos equivalentes com abreviações (ex.: `Vão` e `Vão livre`).
9. Mesma coluna com unidades incompatíveis (m, cm, mm).
10. Células com fórmulas, erros, datas, texto numérico e separador decimal brasileiro.
11. Planilhas com filtros, linhas ocultas e intervalos nomeados.
12. Arquivos grandes, corrompidos, protegidos ou com aba vazia.
13. Dados que parecem duplicados, mas pertencem a obras ou elementos diferentes.
14. Salvar, fechar e reabrir a tabela consolidada, conferindo nulos e metadados de origem.
15. Reimportar o mesmo arquivo e verificar que não ocorre duplicação silenciosa.

## Regras de segurança

- Igualdade normalizada de cabeçalho pode consolidar automaticamente.
- Similaridade textual é apenas sugestão; nunca é autorização para unir.
- Unidade diferente deve ser preservada ou submetida à conversão explícita.
- Ausência de dado é `null`, não zero, texto vazio convertido em zero ou valor estimado.
- Linhas não são unidas por coincidência de obra, vão ou qualquer outro valor.
- Toda linha consolidada deve manter referência à aba e à tabela de origem.
- Se a detecção for ambígua, interromper e pedir revisão em vez de produzir uma tabela potencialmente incorreta.
- A prévia deve informar abas, tabelas, linhas, colunas novas, cabeçalhos repetidos e avisos antes de salvar.

## Como executar

Requer Node.js 26 ou superior no ambiente de desenvolvimento:

```powershell
npm run test:import
```

A compilação do frontend continua separada:

```powershell
npm run build
```

O teste automatizado do motor não substitui a validação de integração com XLSX, catálogo SQLite, grade e exportação. Essa validação deve ser feita com arquivos de teste controlados e cópias dos arquivos reais, nunca sobrescrevendo a planilha original.
