# CIO 0.4.0 — adaptação do protótipo Lovable para desktop

## Objetivo

A versão desktop 0.4.0 adota a organização visual e a experiência de uso do protótipo CIO do Lovable, mas mantém a aplicação PySide6 como produto real. O protótipo web usa dados sintéticos em memória; o desktop usa o workspace SQLite local e os fluxos reais de importação e exportação.

## Mapeamento de módulos

| Protótipo Lovable | Implementação desktop 0.4.0 |
| --- | --- |
| Shell com navegação, estado local e rodapé | Shell PySide6 com menu lateral, base local, rodapé, tema claro/escuro, atalhos e preferências |
| Catálogo técnico | Grade SQLite existente, indicadores reais, filtro por coleção, pesquisa, edição de células, colunas, fórmulas, copiar/colar e exportação |
| Importação guiada | Importação real CSV, XLSX, XLS e XLSB, múltiplas abas, seleção de coleção, tratamento de conflito de nomes e confirmação após gravação |
| Análise de engenharia | Quatro filtros numéricos independentes, tipo de obra, busca global, indicadores, KPIs, estatísticas, seleção de colunas e detalhes do registro |
| Relatórios | Prévia baseada nos registros filtrados e exportação real XLSX, DOCX, PPTX e PDF |
| Preferências | Tema, densidade, contraste, menu lateral e ferramentas de backup |

## Regras de integridade preservadas

- O SQLite existente continua sendo a fonte de dados.
- A importação mantém os cabeçalhos e valores de origem; não aplica mapeamentos ou conversões silenciosas.
- A substituição de tabelas existentes só ocorre depois de a nova importação ser concluída e validada.
- Os filtros da análise são aplicados ao mesmo conjunto usado pelos indicadores, estatísticas, prévia e relatórios.
- O botão Limpar remove os critérios, mas mantém a coleção e a tabela selecionadas.
- A exportação de dados usa o recorte atual e protege textos que poderiam ser interpretados como fórmulas por planilhas.
- Nenhum dado sintético do protótipo Lovable é misturado à base local.

## Diferenças intencionais em relação ao protótipo

O protótipo Lovable é demonstrativo: favoritos, status de validação, dados de exemplo, progresso simulado e algumas confirmações atualizam apenas o estado em memória do navegador. Esses comportamentos não são apresentados como recursos reais do desktop quando não há equivalente no modelo SQLite. A versão desktop prioriza os recursos já suportados pelo banco e pelas rotinas locais.

## Critérios de liberação

A versão só deve ser identificada como 0.4.0 quando:
1. Os testes automatizados e a validação do pacote Windows concluírem sem falhas.
2. A interface for revisada em 1024×768 e 1280×960.
3. Importação, filtros, estatísticas, prévia e exportadores forem conferidos com dados de teste locais.
4. O número da versão e o script de empacotamento forem atualizados juntos.
5. O artefato CIO.exe for gerado em uma pasta de saída separada, sem sobrescrever a versão estável.
