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

