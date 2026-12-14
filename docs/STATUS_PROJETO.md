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


## Atualização Diagnostics — 11/12/2026

- [x] SDK Windows x64 versionado em prerelease e consumido pelo CI do CIO com verificação SHA-256.
- [x] Teste nativo DLL → journal → Inspector aprovado nos três jobs Windows (Python 3.11/3.12/3.13); matriz completa 6/6 (run [48839192471](https://github.com/Lvc4br/ponte/actions/runs/48839192471)).
- [x] Build Windows com DLL incluída no bundle PyInstaller concluído (run [48839192516](https://github.com/Lvc4br/ponte/actions/runs/48839192516)).
- [x] Artefato baixado e inspecionado: [CIO-Windows-Python313](https://github.com/Lvc4br/ponte/actions/runs/48839192516/artifacts/16553197688); CIO.exe 111.613.691 bytes; SHA-256 `db8d2c931bd9dbbb22026e82ec62c05f3cae3665978c36e5beeedf4c9a5e6d05`.
- [x] Referência interna da DLL encontrada no arquivo PE após inspeção do artefato.
- [ ] Confirmar presença da DLL via `pyi-archive_viewer` no CI seguinte (verificação automatizada recém-adicionada).
- [ ] Executar o CIO.exe empacotado no Windows e confirmar que o bootloader extrai/carrega a DLL e que o journal é inspecionável.
- [ ] Medir CPU, RAM, latência e impacto no tamanho em ambiente representativo.
- [ ] Testar falha/ausência do Runtime sem interromper o CIO.
- [ ] Validar em hardware EGT e versões antigas de Windows compatíveis.

O teste DLL→journal→Inspector foi feito pelo processo de teste Python, não pelo CIO.exe empacotado. Portanto, a integração do pacote foi comprovada estruturalmente, mas a execução ponta a ponta do executável ainda não.


## Atualização final — Diagnostics no CIO.exe empacotado (11/12/2026)

- [x] DLL Diagnostics incluída no bundle PyInstaller e localizada por `pyi-archive_viewer`.
- [x] CIO.exe empacotado executado em modo headless pelo workflow Windows.
- [x] Journal produzido pelo CIO.exe validado com Inspector: exatamente dois registros, eventos 1 (início) e 6 (encerramento).
- [x] Build Windows e publicação do artefato aprovados: [run 48845717947](https://github.com/Lvc4br/ponte/actions/runs/48845717947), artefato [CIO-Windows-Python313](https://github.com/Lvc4br/ponte/actions/runs/48845717947/artifacts/16557071386).
- [x] Testes automatizados aprovados em 6/6 combinações Windows/Ubuntu e Python 3.11/3.12/3.13: [run 48845717965](https://github.com/Lvc4br/ponte/actions/runs/48845717965).
- [x] CIO.exe: 111.615.619 bytes; SHA-256 `a59c650e67193fd2abbd9eb553e4612ed480f61b52671bbbf6f2cd7ca9e4b60b`.
- [ ] Teste interativo manual em uma estação EGT.
- [ ] Medições de CPU, RAM, latência e impacto operacional.
- [ ] Testes em hardware EGT e versões antigas do Windows.

O piloto automatizado está fechado no CI; a validação em ambiente real da EGT continua pendente. O PR #17 permanece Draft e não foi mesclado.
