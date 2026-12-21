# ADR — Arquitetura de referência para CIO / PONTE

**Status:** Direção proposta para evolução; não é autorização de reescrita.  
**Relacionado:** EGT-STD-001.

## Contexto
O CIO é uma aplicação de tabelas e dados de engenharia. A implementação recente usa host desktop C#/.NET, interface React/TypeScript e SQLite, com distribuição em executável único. O produto deve permanecer adequado a computadores modestos e operação local.

## Decisão
- Preservar a implementação C# + React/TypeScript + SQLite validada; não reescrever por padronização estética.
- Manter o escopo do CIO concentrado em tabelas de engenharia.
- Usar C# como host e fronteira de integração com Windows; UI não acessa SQLite diretamente.
- Avaliar Python somente para parsers/automação especializados e Rust somente para núcleo intensivo se benchmark justificar.
- Diagnostics pode ser integrado como componente opcional e incremental, mantendo separação entre SDK e código consumidor.
- Publicação deve ser medida por tamanho do executável, tempo de inicialização, RAM, compatibilidade, facilidade de atualização e operação sem privilégios administrativos quando possível.

## Regras de evolução
- Não mesclar branches divergentes sem revisão de histórico, diff, testes e decisão explícita.
- Não adotar API central/PostgreSQL nem nuvem como arquitetura atual por inferência de documentos antigos; isso exigiria decisão separada e aprovação da EGT.
- Mudanças de schema SQLite devem usar migrações versionadas e preservar dados.
- Importação de planilhas deve priorizar integridade, rastreabilidade, mensagens compreensíveis e testes com arquivos representativos.

## Consequências
A padronização reduz variação tecnológica sem descartar trabalho funcional. O motor de processamento permanece decisão aberta até benchmark.
