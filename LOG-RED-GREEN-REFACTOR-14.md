# LOG-RED-GREEN-REFACTOR-14 — Fatia 4: guia e perfil de prova (parser, roteador, carga na subida e endpoints)

Branch `feat/fatia-4-guia-e-perfil`. Escopo (REGRAS_DO_PRODUTO, seção 5): cada prova tem um guia em Markdown em `docs/certificacoes/`, um arquivo por prova; um **roteador**
seleciona o guia pelo código da certificação; o perfil lido passa pela validação de `ExamProfile` (quiz/domain). Decisões da autora aplicadas: D1 formato com coluna Origem em todas as
linhas; D2 os guias são copiados para `dist/apps/api/guias/` e lidos na subida; D3 nota de corte em percentual, com o campo novo "Pontuação oficial de aprovação" (texto livre) mostrado
ao lado dela, sem alterar o REGRAS; D4 dois formatos no guia (4/1 e 5/2); D5 guia inválido impede a API de subir; D6 só a versão atual; D7 os dois endpoints de leitura entram.
Testes só com guias FICTÍCIOS (certificação "Exemplo", códigos tipo FIC-01); nenhum dado do CLF-C02.
Saída abaixo é a real do terminal, filtrada. Cada RED roda contra um esqueleto que compila e lança `not implemented`, ou contra o código antigo.

## Ciclo 1 — domínio: roteador de guias (`GuideRouter`) e pontuação oficial no perfil

No primeiro RED o `exam-profile.spec.ts` nem compilava (o campo novo não existia no tipo). Acrescentei só o campo opcional ao TIPO e refiz o RED, para a falha ser de comportamento.

```
$ npx nx test quiz-domain --skip-nx-cache --output-style=static -- guide-router|exam-profile   # RED
  ● Test suite failed to run
  ● ExamProfile › pontuação oficial de aprovação (texto livre, opcional) › rejects a blank official passing score ("")
  ● ExamProfile › pontuação oficial de aprovação (texto livre, opcional) › rejects a blank official passing score ("   ")
Test Suites: 2 failed, 2 total
Tests:       2 failed, 33 passed, 35 total
```

Nota: no RED, `guide-router.spec.ts` chama o esqueleto na montagem da suíte, então o arquivo inteiro falha sem listar os testes um a um (a lista abaixo traz só o `exam-profile`).

```
$ npx nx test quiz-domain --skip-nx-cache --output-style=static -- guide-router|exam-profile   # GREEN
Test Suites: 2 passed, 2 total
Tests:       55 passed, 55 total
```


## Ciclo 2 — parser do guia em Markdown (`quiz/infra`, `markdown-guide.parser`)

Função pura (texto -> propriedades do perfil), sem biblioteca nova. Devolve todos os problemas do arquivo, cada um com arquivo e linha. O esqueleto lança `not implemented`.

```
$ npx nx test quiz-infra --skip-nx-cache --output-style=static -- markdown-guide   # RED
  ● parseGuideMarkdown — guia fictício válido › reads the profile fields from the table
  ● parseGuideMarkdown — guia fictício válido › reads the two question formats, 4/1 and 5/2
  ● parseGuideMarkdown — guia fictício válido › reads the domains in the order of the table, each with the description of its own block
  ● parseGuideMarkdown — guia fictício válido › reads the origin of every row: official or the author’s decision with the reason
  ● parseGuideMarkdown — guia fictício válido › produces properties that pass ExamProfile.create (the domain validation)
  ● parseGuideMarkdown — guia fictício válido › takes the provider from the guide, nothing fixed in the code
  ● parseGuideMarkdown — guia fictício válido › tolerâncias › accepts CRLF line endings and a BOM
  ● parseGuideMarkdown — guia fictício válido › tolerâncias › accepts extra spaces in the cells and a percent sign in the weights and in the passing score
  ● parseGuideMarkdown — guia fictício válido › tolerâncias › accepts the labels in another case and without accents, and "decisao da autora" without the accent
  ● parseGuideMarkdown — guia fictício válido › tolerâncias › ignores text and unknown headings outside the known sections, and a heading of level 4 inside a description is kept as text
  ● parseGuideMarkdown — guia fictício válido › tolerâncias › accepts the profile fields in any order
  ● parseGuideMarkdown — guia inválido (erros com arquivo e linha) › campos do perfil › reports MISSING_FIELD naming the field "Provedor" when its row is missing
  ● parseGuideMarkdown — guia inválido (erros com arquivo e linha) › campos do perfil › reports MISSING_FIELD naming the field "Nome da certificação" when its row is missing
  ● parseGuideMarkdown — guia inválido (erros com arquivo e linha) › campos do perfil › reports MISSING_FIELD naming the field "Código da prova" when its row is missing
  ● parseGuideMarkdown — guia inválido (erros com arquivo e linha) › campos do perfil › reports MISSING_FIELD naming the field "Versão do guia" when its row is missing
  ● parseGuideMarkdown — guia inválido (erros com arquivo e linha) › campos do perfil › reports MISSING_FIELD naming the field "Total de questões da prova" when its row is missing
  ● parseGuideMarkdown — guia inválido (erros com arquivo e linha) › campos do perfil › reports MISSING_FIELD naming the field "Tamanhos do simulado geral" when its row is missing
  ● parseGuideMarkdown — guia inválido (erros com arquivo e linha) › campos do perfil › reports MISSING_FIELD naming the field "Tempo (minutos)" when its row is missing
  ● parseGuideMarkdown — guia inválido (erros com arquivo e linha) › campos do perfil › reports MISSING_FIELD naming the field "Nota de corte (%)" when its row is missing
  ● parseGuideMarkdown — guia inválido (erros com arquivo e linha) › campos do perfil › reports MISSING_FIELD naming the field "Pontuação oficial de aprovação" when its row is missing
  ● parseGuideMarkdown — guia inválido (erros com arquivo e linha) › campos do perfil › reports DUPLICATE_FIELD with both lines
  ● parseGuideMarkdown — guia inválido (erros com arquivo e linha) › campos do perfil › reports UNKNOWN_FIELD for a typo in a label (and MISSING_FIELD for the one that was meant)
  ● parseGuideMarkdown — guia inválido (erros com arquivo e linha) › campos do perfil › reports INVALID_NUMBER with the line for a bad value in "Total de questões da prova"
  ● parseGuideMarkdown — guia inválido (erros com arquivo e linha) › campos do perfil › reports INVALID_NUMBER with the line for a bad value in "Tempo (minutos)"
  ● parseGuideMarkdown — guia inválido (erros com arquivo e linha) › campos do perfil › reports INVALID_NUMBER with the line for a bad value in "Tempo (minutos) "
  ● parseGuideMarkdown — guia inválido (erros com arquivo e linha) › campos do perfil › reports INVALID_NUMBER with the line for a bad value in "Nota de corte (%)"
  ● parseGuideMarkdown — guia inválido (erros com arquivo e linha) › campos do perfil › reports INVALID_NUMBER with the line for a bad value in "Tamanhos do simulado geral"
  ● parseGuideMarkdown — guia inválido (erros com arquivo e linha) › campos do perfil › reports INVALID_NUMBER with the line for a bad value in "Peso (%)"
  ● parseGuideMarkdown — guia inválido (erros com arquivo e linha) › campos do perfil › reports INVALID_NUMBER with the line for a bad value in "Nº de alternativas"
  ● parseGuideMarkdown — guia inválido (erros com arquivo e linha) › campos do perfil › reports INVALID_NUMBER with the line for a bad value in "Nº de corretas"
  ● parseGuideMarkdown — guia inválido (erros com arquivo e linha) › campos do perfil › reports an empty value as TEMPLATE_NOT_FILLED
  ● parseGuideMarkdown — guia inválido (erros com arquivo e linha) › Origem › reports INVALID_ORIGIN when the column is empty or has another word
  ● parseGuideMarkdown — guia inválido (erros com arquivo e linha) › Origem › requires a reason after "decisão da autora:"
  ● parseGuideMarkdown — guia inválido (erros com arquivo e linha) › Origem › requires the Origem column in the question types and in the domains
  ● parseGuideMarkdown — guia inválido (erros com arquivo e linha) › seções e tabelas › reports MISSING_SECTION when "## Perfil da prova" is missing
  ● parseGuideMarkdown — guia inválido (erros com arquivo e linha) › seções e tabelas › reports MISSING_SECTION when "### Tipos de questão" is missing
  ● parseGuideMarkdown — guia inválido (erros com arquivo e linha) › seções e tabelas › reports MISSING_SECTION when "### Domínios e pesos" is missing
  ● parseGuideMarkdown — guia inválido (erros com arquivo e linha) › seções e tabelas › reports MISSING_SECTION when "## Descrição do conteúdo de cada domínio" is missing
  ● parseGuideMarkdown — guia inválido (erros com arquivo e linha) › seções e tabelas › reports DUPLICATE_SECTION for a repeated section
  ● parseGuideMarkdown — guia inválido (erros com arquivo e linha) › seções e tabelas › reports INVALID_TABLE_HEADER when the header columns are wrong
  ● parseGuideMarkdown — guia inválido (erros com arquivo e linha) › seções e tabelas › reports INVALID_TABLE_ROW when a row has the wrong number of columns
  ● parseGuideMarkdown — guia inválido (erros com arquivo e linha) › seções e tabelas › reports EMPTY_TABLE for a table with only the header
  ● parseGuideMarkdown — guia inválido (erros com arquivo e linha) › modelo não preenchido › reports TEMPLATE_NOT_FILLED for blank and "<...>" rows
  ● parseGuideMarkdown — guia inválido (erros com arquivo e linha) › modelo não preenchido › reports a description that still has the template text
  ● parseGuideMarkdown — guia inválido (erros com arquivo e linha) › modelo não preenchido › the real template file is refused as not filled
  ● parseGuideMarkdown — guia inválido (erros com arquivo e linha) › domínios e descrições › reports MISSING_DOMAIN_DESCRIPTION for a domain of the table with no description block
  ● parseGuideMarkdown — guia inválido (erros com arquivo e linha) › domínios e descrições › reports UNKNOWN_DOMAIN_DESCRIPTION for a block of a domain that is not in the table
  ● parseGuideMarkdown — guia inválido (erros com arquivo e linha) › domínios e descrições › reports DOMAIN_NAME_MISMATCH when the name in the description differs from the table
  ● parseGuideMarkdown — guia inválido (erros com arquivo e linha) › domínios e descrições › reports DUPLICATE_DOMAIN_CODE for a repeated code in the table
  ● parseGuideMarkdown — guia inválido (erros com arquivo e linha) › domínios e descrições › reports DUPLICATE_DOMAIN_DESCRIPTION for two blocks of the same domain
  ● parseGuideMarkdown — guia inválido (erros com arquivo e linha) › relatório › returns ALL the problems of the file at once, ordered by line, each with the file name
  ● parseGuideMarkdown — guia inválido (erros com arquivo e linha) › relatório › a file with no content at all is refused with every section missing
Test Suites: 1 failed, 1 total
Tests:       55 failed, 55 total
```

```
$ npx nx test quiz-infra --skip-nx-cache --output-style=static -- markdown-guide   # GREEN
Test Suites: 1 passed, 1 total
Tests:       55 passed, 55 total
```

```
$ npx nx test quiz-infra --skip-nx-cache --output-style=static -- markdown-guide   # GREEN (depois de trocar o BOM literal por \\uFEFF, que o lint recusava)
Test Suites: 1 passed, 1 total
Tests:       55 passed, 55 total
```

## Ciclo 3 — contratos: `officialPassingScore` no perfil e `CertificationSummarySchema`

RED do perfil contra o schema antigo (o campo novo é descartado); RED do resumo contra um esqueleto `z.object({})`.

```
$ npx nx test shared-contracts --skip-nx-cache --output-style=static -- exam-profile|certification   # RED
  ● CertificationSummarySchema — item da lista de certificações › accepts a summary and returns it unchanged
  ● CertificationSummarySchema — item da lista de certificações › requires code
  ● CertificationSummarySchema — item da lista de certificações › requires provider
  ● CertificationSummarySchema — item da lista de certificações › requires name
  ● CertificationSummarySchema — item da lista de certificações › requires guideVersion
  ● CertificationSummarySchema — item da lista de certificações › rejects blank texts
  ● ExamProfileSchema — estrutura › keeps the optional official passing score (free text) when it is given
  ● ExamProfileSchema — estrutura › rejects a blank or non-text official passing score
Test Suites: 2 failed, 2 total
Tests:       8 failed, 53 passed, 61 total
```

```
$ npx nx test shared-contracts --skip-nx-cache --output-style=static -- exam-profile|certification   # GREEN
Test Suites: 2 passed, 2 total
Tests:       61 passed, 61 total
```

## Ciclo 4 — aplicação: carga dos guias (`LoadGuides`) e use cases de leitura

Testados com fakes dos ports (sem disco, sem Nest).

```
$ npx nx test quiz-application --skip-nx-cache --output-style=static -- guides.use-cases   # RED
  ● LoadGuidesUseCase — carga dos guias na subida › builds the router with every valid guide
  ● LoadGuidesUseCase — carga dos guias na subida › loads an empty list of guides as an empty router (no guide delivered yet)
  ● LoadGuidesUseCase — carga dos guias na subida › runs every profile through the domain validation: weights that do not add up to 100 fail with the file name
  ● LoadGuidesUseCase — carga dos guias na subida › refuses a guide with weights above 100
  ● LoadGuidesUseCase — carga dos guias na subida › refuses a guide with an exam size above the total
  ● LoadGuidesUseCase — carga dos guias na subida › refuses a guide with a passing score of 0
  ● LoadGuidesUseCase — carga dos guias na subida › refuses a guide with a repeated format
  ● LoadGuidesUseCase — carga dos guias na subida › refuses a guide with a blank official passing score
  ● LoadGuidesUseCase — carga dos guias na subida › passes the parser problems through, with file and line
  ● LoadGuidesUseCase — carga dos guias na subida › collects the problems of ALL the files before failing, none hidden by the others
  ● LoadGuidesUseCase — carga dos guias na subida › refuses two guides with the same certification code, naming both files
  ● LoadGuidesUseCase — carga dos guias na subida › refuses a file whose name does not match the provider and the code inside it
  ● LoadGuidesUseCase — carga dos guias na subida › the error message lists every problem as file:line [code] message, ready to show when the API refuses to start
  ● ListCertificationsUseCase e GetCertificationProfileUseCase › lists a summary of every loaded guide in a stable order by code, valid for the contract
  ● ListCertificationsUseCase e GetCertificationProfileUseCase › lists nothing when there are no guides
  ● ListCertificationsUseCase e GetCertificationProfileUseCase › returns the full profile of the requested code, with the domain descriptions and the official passing score, valid for the contract
  ● ListCertificationsUseCase e GetCertificationProfileUseCase › does not put officialPassingScore in the profile when the guide has none
  ● ListCertificationsUseCase e GetCertificationProfileUseCase › answers CERTIFICATION_NOT_FOUND for an unknown code and INVALID_CERTIFICATION_CODE for a blank one
  ● ListCertificationsUseCase e GetCertificationProfileUseCase › returns exactly the guide of the code, never mixing two guides
Test Suites: 1 failed, 1 total
Tests:       19 failed, 19 total
```

```
$ npx nx test quiz-application --skip-nx-cache --output-style=static -- guides.use-cases   # GREEN
Test Suites: 1 passed, 1 total
Tests:       19 passed, 19 total
```

## Ciclo 5 — infra: `FileSystemGuideSource`, módulo de carga na subida e guias reais do repositório

Pastas temporárias com guias fictícios. O módulo falha ao ser criado quando há guia inválido (é o que impede a API de subir).

```
$ npx nx test quiz-infra --skip-nx-cache --output-style=static -- guide/   # RED
  ● FileSystemGuideSource › reads each guide (*.md) of the directory and parses it, in a stable order by file name
  ● FileSystemGuideSource › ignores _modelo.md, README.md, other extensions and sub-directories (even one named *.md)
  ● FileSystemGuideSource › takes *.MD in any case
  ● FileSystemGuideSource › turns the problems of an invalid guide into an error entry with file and line, without stopping at the first file
  ● FileSystemGuideSource › reads UTF-8 with accents
  ● FileSystemGuideSource › an empty directory gives no entries
  ● FileSystemGuideSource › fails with GuideDirectoryError (naming the path) when the directory does not exist
  ● FileSystemGuideSource › turns an unreadable file into an UNREADABLE_FILE entry that names the file
  ● CertificationInfraModule — carga na subida › loads the guides once and serves the list and the profile through the use cases
  ● CertificationInfraModule — carga na subida › starts with an empty directory (no guide delivered yet) and lists nothing
  ● CertificationInfraModule — carga na subida › REFUSES TO START when a guide is invalid, listing every problem of every file
  ● CertificationInfraModule — carga na subida › REFUSES TO START when the weights do not add up to 100
  ● CertificationInfraModule — carga na subida › REFUSES TO START when the guides directory does not exist
  ● guias reais de docs/certificacoes › every real guide is valid (format, weights adding up to 100, descriptions, origins) and the file name matches provider and code
  ● guias reais de docs/certificacoes › the template and the README are not loaded as guides
Test Suites: 3 failed, 1 passed, 4 total
Tests:       15 failed, 58 passed, 73 total
```

```
$ npx nx test quiz-infra --skip-nx-cache --output-style=static -- guide/   # GREEN
Test Suites: 4 passed, 4 total
Tests:       73 passed, 73 total
```

## Ciclo 6 — API: `/api/certifications`, carga na subida e cópia dos guias no build

Testes por HTTP real (porta efêmera) com guias fictícios em pasta temporária. O RED do empacotamento roda contra o webpack antigo (sem a cópia).

```
$ npx nx test api --skip-nx-cache --output-style=static -- certifications|guides-packaging   # RED
  ● CertificationsController (HTTP, guias fictícios em pasta temporária) › GET /api/certifications lists the loaded guides in a stable order by code, valid for the contract
  ● CertificationsController (HTTP, guias fictícios em pasta temporária) › GET /api/certifications is an empty list when there are no guides yet
  ● CertificationsController (HTTP, guias fictícios em pasta temporária) › GET /api/certifications/:code returns the full profile of that guide, valid for ExamProfileSchema, with the domain descriptions and the official passing score
  ● CertificationsController (HTTP, guias fictícios em pasta temporária) › finds the code in another case
  ● CertificationsController (HTTP, guias fictícios em pasta temporária) › answers 404 CERTIFICATION_NOT_FOUND for a code with no guide, without file paths or guide text in the response
  ● CertificationsController (HTTP, guias fictícios em pasta temporária) › treats the code ..%2F..%2Fetc%2Fpasswd as a plain key: 404, nothing from the disk
  ● CertificationsController (HTTP, guias fictícios em pasta temporária) › treats the code %2e%2e%2f%2e%2e%2fsecret as a plain key: 404, nothing from the disk
  ● CertificationsController (HTTP, guias fictícios em pasta temporária) › treats the code FIC-01%2F..%2FFIC-02 as a plain key: 404, nothing from the disk
  ● CertificationsController (HTTP, guias fictícios em pasta temporária) › treats the code C%3A%5Cwindows as a plain key: 404, nothing from the disk
  ● CertificationsController (HTTP, guias fictícios em pasta temporária) › answers 400 INVALID_CERTIFICATION_CODE for a code made only of spaces
  ● empacotamento dos guias no build da API › copies docs/certificacoes/*.md to the guias/ folder of the build
  ● empacotamento dos guias no build da API › does not copy the template nor the README
  ● empacotamento dos guias no build da API › keeps copying the regular assets of the API
Test Suites: 2 failed, 2 total
Tests:       13 failed, 1 passed, 14 total
```

```
$ npx nx test api --skip-nx-cache --output-style=static -- certifications|guides-packaging   # GREEN, tentativa 1: 1 falha, no spec de empacotamento (o plugin do webpack normaliza as entradas de assets para caminhos absolutos; o spec esperava a string original). O spec foi corrigido, a configuração não mudou
  ● empacotamento dos guias no build da API › keeps copying the regular assets of the API
Test Suites: 1 failed, 1 passed, 2 total
Tests:       1 failed, 13 passed, 14 total
```

```
$ npx nx test api --skip-nx-cache --output-style=static -- certifications|guides-packaging   # GREEN, tentativa 2
Test Suites: 2 passed, 2 total
Tests:       14 passed, 14 total
```


### Ciclo 6b — achado ao conferir o build real

Depois do GREEN, rodei `npx nx build api` e olhei `dist/apps/api`: com `ignore: ["_modelo.md","README.md"]` e ZERO guias reais (hoje só há o modelo e o README), o `dist/apps/api/guias/` **nem é criado**, e a API se recusaria a subir (pasta ausente) até existir o primeiro guia. Decisão: copiar TODOS os `*.md` (o README sempre existe, então a pasta sempre é criada); o carregador já ignora `_modelo.md` e `README.md`. Teste do empacotamento ajustado primeiro (RED), depois a configuração.

```
$ npx nx test api --skip-nx-cache --output-style=static -- guides-packaging   # RED (6b)
  ● empacotamento dos guias no build da API › copies the README too, so the guias/ folder ALWAYS exists in the build even with zero guides (the loader ignores README.md and _modelo.md)
Test Suites: 1 failed, 1 total
Tests:       1 failed, 2 passed, 3 total
```

```
$ npx nx test api --skip-nx-cache --output-style=static -- guides-packaging   # GREEN (6b)
Test Suites: 1 passed, 1 total
Tests:       3 passed, 3 total
```

### Ciclo 6c — a API compilada de verdade (`dist/apps/api/main.js`), conferida à mão

Guias FICTÍCIOS em pastas temporárias; `GUIDES_DIR` aponta para elas.

```
$ npx nx build api && ls dist/apps/api/guias            -> README.md  _modelo.md   (a pasta existe mesmo sem guia real)
pasta padrão, zero guias reais        -> GET /api/certifications = []   + aviso no log: "Nenhum guia de certificação encontrado em .../dist/apps/api/guias"
GUIDES_DIR com um guia fictício válido -> lista [{"code":"FIC-01","provider":"Exemplo",...}]; GET /api/certifications/fic-01 = perfil com os 4 domínios e
                                          descrições, 70, "700 de 1.000", formatos 4/1 e 5/2; NAO-EXISTE = 404 CERTIFICATION_NOT_FOUND;
                                          ..%2F..%2Fetc%2Fpasswd = 404 (só chave de busca, nada do disco)
GUIDES_DIR com pesos somando 99        -> a API NÃO sobe: "GuideLoadFailedError: Invalid certification guide(s), 1 problem(s): exemplo-fic-01.md [INVALID_WEIGHTS_SUM] ... got 99."
GUIDES_DIR inexistente                 -> a API NÃO sobe: "GuideDirectoryError: Cannot read the guides directory ..."
```

## Ciclo 7 — resultado da prova: pontuação oficial e provedor vindos do guia (domínio, contrato, aplicação, API e tela)

D3: ao lado da nota de corte em percentual aparece a pontuação oficial do guia (texto livre) e o nome do provedor, que vem do guia, nunca fixo. No estudo os dois campos são nulos, como o veredito.

```
$ npx nx test quiz-domain --skip-nx-cache --output-style=static -- exam-attempt   # RED (domínio; o tipo ganhou os campos, o valor ainda é nulo)
  ● ExamAttempt — modo prova › shows the official passing score and the provider of the guide next to the passing score, in the exam mode
  ● ExamAttempt — modo prova › has no official passing score when the guide did not give one, but still names the provider
Test Suites: 1 failed, 1 total
Tests:       2 failed, 33 passed, 35 total
```

```
$ npx nx test shared-contracts --skip-nx-cache --output-style=static -- exam-attempt-api   # RED (contrato)
  ● feedback e resultado › accepts an exam result with pass/fail and the review
  ● feedback e resultado › requires officialPassingScore and certificationProvider (free text or null, never missing nor blank)
Test Suites: 1 failed, 1 total
Tests:       2 failed, 19 passed, 21 total
```

```
$ npx nx test quiz-domain --skip-nx-cache --output-style=static -- exam-attempt   # GREEN (domínio)
Test Suites: 1 passed, 1 total
Tests:       35 passed, 35 total
```

```
$ npx nx test shared-contracts --skip-nx-cache --output-style=static -- exam-attempt-api   # GREEN (contrato)
Test Suites: 1 passed, 1 total
Tests:       21 passed, 21 total
```

```
$ npx nx test quiz-application --skip-nx-cache --output-style=static -- use-cases   # GREEN (aplicação: o mapper passa os campos; testes ajustados)
Test Suites: 2 passed, 2 total
Tests:       38 passed, 38 total
```

```
$ npx nx test api --skip-nx-cache --output-style=static -- exam-attempt   # GREEN (API por HTTP, exame fictício sem pontuação oficial)
Test Suites: 1 passed, 1 total
Tests:       10 passed, 10 total
```

```
$ npx nx test web --skip-nx-cache --output-style=static -- simulado-screen|exam-attempt-client   # RED
  ● SimuladoScreen — resultado › shows the official passing score of the guide and the provider next to the passing score in percent (everything from the server)
  ● SimuladoScreen — resultado › takes the provider name from the server, nothing fixed in the screen (another provider, another text)
Test Suites: 1 failed, 1 passed, 2 total
Tests:       2 failed, 42 passed, 44 total
```

```
$ npx nx test web --skip-nx-cache --output-style=static -- simulado-screen|exam-attempt-client   # GREEN
Test Suites: 2 passed, 2 total
Tests:       44 passed, 44 total
```

```
$ npx nx test web --skip-nx-cache --output-style=static -- simulado-screen   # GREEN (frase simplificada: a origem monta 'pontuação oficial de <provedor>')
Test Suites: 1 passed, 1 total
Tests:       35 passed, 35 total
```

```
$ npx nx test quiz-application --skip-nx-cache --output-style=static -- use-cases   # GREEN (teste de regressão com a pontuação oficial do guia)
Test Suites: 2 passed, 2 total
Tests:       39 passed, 39 total
```

```
$ npx nx test quiz-infra --skip-nx-cache --output-style=static -- markdown-guide|real-guides   # GREEN (novo _modelo.md: continua recusado como 'não preenchido', e os guias reais, hoje zero, passam)
Test Suites: 2 passed, 2 total
Tests:       58 passed, 58 total
```


### Ciclo 7b — guarda contra desvio entre o `_modelo.md` e o parser

Teste novo: o `_modelo.md` real, preenchido com valores FICTÍCIOS, passa pelo parser e por `ExamProfile.create`. Se alguém mudar o modelo ou o parser sem o outro, este teste quebra.

```
$ npx nx test quiz-infra --skip-nx-cache --output-style=static -- markdown-guide   # GREEN (já nasce verde: o parser e o modelo foram escritos de acordo; o teste é uma guarda, não um RED)
Test Suites: 1 passed, 1 total
Tests:       56 passed, 56 total
```

## Fechamento — verificação (2026-12-01)

```
$ npx nx run-many -t lint --skip-nx-cache        # 14 projetos, 0 erros
$ npx nx run-many -t typecheck --skip-nx-cache   # 14 projetos
$ npx nx run-many -t test --skip-nx-cache        # 14 projetos, 905 testes
$ npx nx run-many -t build --skip-nx-cache       # 14 projetos
$ npm run test:cov                               # o do CI; limiares de 80% respeitados (exit 0)
  Testes: shared-domain 26, shared-contracts 195, shared-prisma 5, import-domain 44, identity-domain 23, import-application 34, identity-infra 6, import-infra 112,
          quiz-domain 168, quiz-application 39, quiz-infra 92, api 50, web 111
```

Cada alvo rodou separado (rodar lint, typecheck, test e build juntos no mesmo comando dá uma corrida conhecida entre `web:typecheck` e `web:build`).

Fora do escopo desta fatia: o simulado fictício de `/simulado` continua com o JSON fictício (a fonte dele troca na fatia do banco geral); `QuestionType`, import, contratos de IA e
Prisma ficam como estão até a Fatia 3b; nenhuma regra do `REGRAS_DO_PRODUTO.md` foi alterada; nenhum dado do CLF-C02 aparece em teste, fixture ou documento.
