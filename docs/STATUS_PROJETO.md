# Situação do projeto

**Produto:** PONTE — Gerenciador Universal de Dados e Documentos  
**Branch:** main  
**Escopo:** gerenciador local-first para projetos de qualquer área; pontes/obras são um conjunto legado.

## Implementado no código

- [x] Workspace genérico com projetos, tabelas, colunas e registros.
- [x] Tipos texto, inteiro, decimal, booleano, data, data/hora e JSON.
- [x] CRUD de projetos, tabelas, colunas e registros no backend.
- [x] Validação de tipos, campos obrigatórios, padrões e nomes únicos.
- [x] Filtros, ordenação e paginação no backend.
- [x] Relacionamentos entre colunas de tabelas do mesmo projeto.
- [x] Fórmulas seguras por AST, com colunas calculadas e referências entre colunas.
- [x] Interface inicial para projetos, tabelas, edição de células e colunas calculadas.
- [x] Importação/exportação inicial de CSV e XLSX/XLSM.
- [x] Migração aditiva do workspace SQLite v1 para v2.
- [x] Associação de documentos do catálogo a projetos no backend.\n- [x] Backup SQLite consistente, manifesto SHA-256, verificação e restauração com cópia de segurança.\n- [x] Ações de backup/restauração na interface.\n- [x] Plano detalhado de testes de usuário e regressão.
- [x] Scanner recursivo, catálogo documental e biblioteca integrada à interface.\n- [x] Progresso por arquivo e cancelamento seguro entre arquivos.
- [x] Leitores iniciais de PDF, DOC/DOCX, PPT/PPTX, RTF, ODT/ODP, XLS/XLSX/XLSM/XLSB, CSV/TXT/MD/JSON/XML, imagens, DXF, DWG opcional, IFC opcional e reconhecimento RVT/RFA.
- [x] Proteção inicial contra arquivos Office compactados suspeitos.
- [x] Testes automatizados adicionados para workspace, fórmulas, importação/exportação, scanner e catálogo.

## Ainda precisa ser verificado

- [ ] Resultado real do GitHub Actions após os últimos commits.
- [ ] Build Windows e smoke test do executável.
- [ ] Compatibilidade do PyInstaller com todos os leitores e plugins Qt.
- [ ] Execução em Windows limpo sem Python instalado.
- [ ] Testes de backup/restauração com banco real de cópia e confirmação de preservação dos registros legados.
- [ ] Testes com arquivos reais de DOC/DOCX/PDF/XLS/XLSX/PPT/PPTX/DWG/IFC/RVT autorizados.
- [ ] OCR com Tesseract e idiomas português/inglês.
- [ ] Conversão DOC/PPT/RTF/ODT/ODP com LibreOffice.
- [ ] Conversão DWG com ODA File Converter.
- [ ] Leitura IFC com IfcOpenShell.
- [ ] Relatório exportável da análise documental.
- [ ] UX de edição em lote, copiar/colar, desfazer/refazer e filtros visuais.
- [ ] Revisão de segurança, desempenho, acessibilidade e usabilidade.
- [ ] Executar o [plano de testes de usuário](PLANO_TESTES_USUARIO.md) antes de considerar substituição de planilhas complexas.

## Limitações conhecidas

Não existe leitura integral de qualquer formato. RVT/RFA não têm leitor direto. DWG depende de conversor externo. OCR, LibreOffice e IfcOpenShell dependem de instalações adicionais. Office avançado, geometria CAD/BIM, macros, objetos incorporados e funções avançadas do Excel não são integralmente suportados.

## Preservação

- Não publicar SQL real, bancos locais, planilhas internas, documentos corporativos ou credenciais.
- A migração genérica usa tabelas novas e não deve apagar registros legados.
- Fazer backup de `data/registros.sqlite3` antes da atualização do PC.
- Não atualizar o PC até o CI e o pacote Windows serem verificados.


## Integração piloto Diagnostics — 11/12/2026

- [x] Adaptador opcional `ctypes` criado no branch `feature/cio-diagnostics-pilot`.
- [x] CIO inicializa sem falhar quando a biblioteca nativa está ausente ou incompatível.
- [x] Eventos atualmente limitados a início e encerramento; sem conteúdo de engenharia ou dados pessoais.
- [x] Testes automatizados aprovados em seis combinações Windows/Ubuntu e Python 3.11, 3.12 e 3.13 (run [48836756402](https://github.com/Lvc4br/ponte/actions/runs/48836756402)).
- [x] Build Windows do CIO.exe concluído e artefato inspecionado: 111.495.036 bytes; SHA-256 `3c2b325293e7f3c79c8e5e9c2a282742a1cb026c5035cf58132fb355256984df` (run [48836756405](https://github.com/Lvc4br/ponte/actions/runs/48836756405)). O build não inclui a DLL Diagnostics.
- [ ] DLL Diagnostics 0.1.0 validada adicionada em `vendor/diagnostics/`.
- [ ] Executar CIO.exe com DLL incluída e confirmar journal via `diag_inspect`.
- [ ] Medir acréscimo de tamanho, CPU, RAM e latência.
- [ ] Testar falha/ausência do Runtime sem interromper o CIO.

Relatório: [REPORT_DIAGNOSTICS_PILOT_2026-12-11.md](REPORT_DIAGNOSTICS_PILOT_2026-12-11.md). O PR #17 permanece draft e não foi mesclado.
