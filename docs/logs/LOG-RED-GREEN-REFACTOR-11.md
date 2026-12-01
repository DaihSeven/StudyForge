# LOG-RED-GREEN-REFACTOR-11 — Fatia 2: contratos Zod do simulado (`shared/contracts`)

Branch `feat/fatia-2-contratos-simulado`. Escopo: contratos novos em `libs/shared/contracts` (perfil da prova, questão, modo, respostas e resultado,
conforme `docs/REGRAS_DO_PRODUTO.md`, seções 5, 6, 9 e 10), fixture da Fatia 1 validado por eles e `simulado-types.ts` substituído pelos tipos
inferidos. Os contratos de geração por IA (`generate-draft-questions`, `generated-draft-question`) não foram tocados: mudam na Fatia 8.
Saída abaixo é a real do terminal, filtrada para as linhas de resultado (nomes dos testes que falharam e totais).

Regra do CLAUDE.md respeitada: `shared/contracts` valida só **estrutura** (campos, tipos, obrigatoriedade, textos não vazios, explicação, faixa 0..100 de
percentual). Regras de domínio ("pesos somam 100", "questão corresponde a um tipo do perfil", "nº de corretas = o do tipo", letras em ordem, nota de
corte 1..100, aritmética do resultado) seguem como **testes** e vão para `quiz/domain` na Fatia 3. Cada contrato tem um bloco de testes dizendo
explicitamente o que o schema NÃO impõe. Os schemas novos não importam `shared/domain`: não há 4/1 e 5/2 fixos neles.

Respostas da autora às perguntas da proposta, todas aplicadas:
- P1: a questão tem `type: { alternatives, correct }` (mesmo schema do perfil), no lugar de `selectCount`.
- P2: faixa 0..100 no contrato só para o `percent` do resultado (total e por domínio) e para `weightPercent`; a nota de corte 1..100 fica no domínio.
- P3: fixture com `totalQuestions` 25, 30 minutos e `examSizes` [25]. A escala do tempo (proporcional, arredondada para cima) não foi implementada e está
  registrada no AGENT.md como pendência da Fatia 3.

Nos RED existe um esqueleto (stub) `z.object({})` que compila e descarta os campos. Por isso os testes de "o que NÃO é do contrato" (que esperam
aceitar) passam no RED, e só os de estrutura e de rejeição falham.

## Ciclo 1 — perfil da prova (`exam-profile.schema.spec.ts`)

```
$ npx nx test shared-contracts --skip-nx-cache --output-style=static -- exam-profile   # RED
  ● ExamProfileSchema — estrutura › accepts a complete profile and returns it unchanged
  ● ExamProfileSchema — estrutura › rejects a profile without certification, pointing at the field
  ● ExamProfileSchema — estrutura › rejects a profile without guideVersion, pointing at the field
  ● ExamProfileSchema — estrutura › rejects a profile without totalQuestions, pointing at the field
  ● ExamProfileSchema — estrutura › rejects a profile without examSizes, pointing at the field
  ● ExamProfileSchema — estrutura › rejects a profile without domains, pointing at the field
  ● ExamProfileSchema — estrutura › rejects a profile without questionTypes, pointing at the field
  ● ExamProfileSchema — estrutura › rejects a profile without durationMinutes, pointing at the field
  ● ExamProfileSchema — estrutura › rejects a profile without passingScorePercent, pointing at the field
  ● ExamProfileSchema — estrutura › rejects a certification without provider
  ● ExamProfileSchema — estrutura › rejects a certification without name
  ● ExamProfileSchema — estrutura › rejects a certification without code
  ● ExamProfileSchema — estrutura › rejects totalQuestions = 0
  ● ExamProfileSchema — estrutura › rejects totalQuestions = 2.5
  ● ExamProfileSchema — estrutura › rejects totalQuestions = "25"
  ● ExamProfileSchema — estrutura › rejects durationMinutes = 0
  ● ExamProfileSchema — estrutura › rejects durationMinutes = -30
  ● ExamProfileSchema — estrutura › rejects durationMinutes = 1.5
  ● ExamProfileSchema — estrutura › rejects durationMinutes = "30"
  ● ExamProfileSchema — estrutura › rejects passingScorePercent = 70.5
  ● ExamProfileSchema — estrutura › rejects passingScorePercent = "70"
  ● ExamProfileSchema — estrutura › rejects empty examSizes
  ● ExamProfileSchema — estrutura › rejects examSizes with zero
  ● ExamProfileSchema — estrutura › rejects examSizes with a fraction
  ● ExamProfileSchema — estrutura › rejects empty domains
  ● ExamProfileSchema — estrutura › rejects empty questionTypes
  ● ExamProfileSchema — estrutura › rejects a blank certification code, guide version and domain texts ("")
  ● ExamProfileSchema — estrutura › rejects a blank certification code, guide version and domain texts ("   ")
  ● ExamProfileSchema — estrutura › ignores unknown keys instead of rejecting them
  ● ExamDomainSchema — weightPercent é um percentual de 0 a 100 › rejects -1
  ● ExamDomainSchema — weightPercent é um percentual de 0 a 100 › rejects 101
  ● ExamDomainSchema — weightPercent é um percentual de 0 a 100 › rejects 12.5
  ● ExamDomainSchema — weightPercent é um percentual de 0 a 100 › rejects "40"
  ● ExamQuestionTypeSchema — formato configurável, sem 4/1 e 5/2 fixos › rejects {"alternatives": 0, "correct": 1}
  ● ExamQuestionTypeSchema — formato configurável, sem 4/1 e 5/2 fixos › rejects {"alternatives": 4, "correct": 0}
  ● ExamQuestionTypeSchema — formato configurável, sem 4/1 e 5/2 fixos › rejects {"alternatives": 4.5, "correct": 1}
  ● ExamQuestionTypeSchema — formato configurável, sem 4/1 e 5/2 fixos › rejects {"alternatives": 4, "correct": 1.5}
  ● ExamQuestionTypeSchema — formato configurável, sem 4/1 e 5/2 fixos › rejects {"alternatives": "4", "correct": 1}
  ● ExamQuestionTypeSchema — formato configurável, sem 4/1 e 5/2 fixos › rejects {"alternatives": 4}
  ● ExamQuestionTypeSchema — formato configurável, sem 4/1 e 5/2 fixos › rejects {"correct": 1}
Test Suites: 1 failed, 1 total
Tests:       40 failed, 12 passed, 52 total
exit=1
```

GREEN: `ExamQuestionTypeSchema` (`alternatives` e `correct` inteiros >= 1), `ExamDomainSchema` (textos não vazios, `weightPercent` inteiro 0..100) e
`ExamProfileSchema` (certificação, `guideVersion`, `totalQuestions`, `examSizes`, `domains`, `questionTypes`, `durationMinutes`, `passingScorePercent`),
mais o helper `nonBlankText` (rejeita "" e só espaços).

```
$ npx nx test shared-contracts --skip-nx-cache --output-style=static -- exam-profile   # GREEN
Test Suites: 1 passed, 1 total
Tests:       52 passed, 52 total
exit=0
```

REFACTOR: nenhum.

## Ciclo 2 — questão (`exam-question.schema.spec.ts`)

```
$ npx nx test shared-contracts --skip-nx-cache --output-style=static -- exam-question   # RED
  ● ExamQuestionSchema — estrutura › accepts a question with 4 alternatives, 1 correct and returns it unchanged
  ● ExamQuestionSchema — estrutura › accepts a question with 5 alternatives, 2 correct and returns it unchanged
  ● ExamQuestionSchema — estrutura › accepts a question with 3 alternatives, 1 correct (no fixed format) and returns it unchanged
  ● ExamQuestionSchema — estrutura › rejects a question without id, pointing at the field
  ● ExamQuestionSchema — estrutura › rejects a question without certificationCode, pointing at the field
  ● ExamQuestionSchema — estrutura › rejects a question without domainId, pointing at the field
  ● ExamQuestionSchema — estrutura › rejects a question without statement, pointing at the field
  ● ExamQuestionSchema — estrutura › rejects a question without explanation, pointing at the field
  ● ExamQuestionSchema — estrutura › rejects a question without type, pointing at the field
  ● ExamQuestionSchema — estrutura › rejects a question without alternatives, pointing at the field
  ● ExamQuestionSchema — estrutura › rejects a blank id
  ● ExamQuestionSchema — estrutura › rejects a blank certificationCode
  ● ExamQuestionSchema — estrutura › rejects a blank domainId
  ● ExamQuestionSchema — estrutura › rejects a blank statement
  ● ExamQuestionSchema — estrutura › rejects an empty list of alternatives
  ● ExamQuestionSchema — estrutura › requires a valid type from the profile format: positive integers for alternatives and correct
  ● ExamQuestionSchema — estrutura › does not carry the old selectCount field: it is ignored, not kept
  ● ExamQuestionSchema — explicação obrigatória (REGRAS 6) › rejects a missing explanation with a clear message
  ● ExamQuestionSchema — explicação obrigatória (REGRAS 6) › rejects an explanation that is blank ("") with a clear message
  ● ExamQuestionSchema — explicação obrigatória (REGRAS 6) › rejects an explanation that is blank (" ") with a clear message
  ● ExamQuestionSchema — explicação obrigatória (REGRAS 6) › rejects an explanation that is blank ("
  ● ExamQuestionSchema — explicação obrigatória (REGRAS 6) › rejects an explanation that is not text
  ● ExamAlternativeSchema › rejects the letter "a"
  ● ExamAlternativeSchema › rejects the letter "AB"
  ● ExamAlternativeSchema › rejects the letter ""
  ● ExamAlternativeSchema › rejects the letter "1"
  ● ExamAlternativeSchema › rejects the letter " A"
  ● ExamAlternativeSchema › rejects a blank text ("")
  ● ExamAlternativeSchema › rejects a blank text ("   ")
  ● ExamAlternativeSchema › requires isCorrect to be a boolean
Test Suites: 1 failed, 1 total
Tests:       30 failed, 5 passed, 35 total
exit=1
```

GREEN: `ExamAlternativeSchema` (letra A-Z, texto não vazio, `isCorrect` booleano) e `ExamQuestionSchema` (`id`, `certificationCode`, `domainId`, `type`,
`statement`, `alternatives` com pelo menos 1 item, `explanation`). A explicação é obrigatória: ausente dá "Explanation is required."; "" ou só espaços dá
"Explanation cannot be blank.". O campo antigo `selectCount` é ignorado (não é mantido).

```
$ npx nx test shared-contracts --skip-nx-cache --output-style=static -- exam-question   # GREEN
Test Suites: 1 passed, 1 total
Tests:       35 passed, 35 total
exit=0
```

REFACTOR: nenhum.

## Ciclo 3 — modo, respostas e resultado (`exam-attempt.schema.spec.ts`)

```
$ npx nx test shared-contracts --skip-nx-cache --output-style=static -- exam-attempt   # RED
  ● ExamModeSchema — modos estudo e prova (REGRAS 9) › accepts STUDY
  ● ExamModeSchema — modos estudo e prova (REGRAS 9) › accepts EXAM
  ● ExamAnswersSchema — letras marcadas por questão › accepts a record of question id to marked letters, including an emptied selection
  ● ExamAnswersSchema — letras marcadas por questão › rejects {"q01": "A"}
  ● ExamAnswersSchema — letras marcadas por questão › rejects {"q01": [Array]}
  ● ExamAnswersSchema — letras marcadas por questão › rejects {"q01": null}
  ● ExamDomainResultSchema › accepts a domain result and returns it unchanged
  ● ExamDomainResultSchema › rejects a domain result without domainId
  ● ExamDomainResultSchema › rejects a domain result without name
  ● ExamDomainResultSchema › rejects a domain result without correct
  ● ExamDomainResultSchema › rejects a domain result without total
  ● ExamDomainResultSchema › rejects a domain result without percent
  ● ExamDomainResultSchema › rejects correct = -1
  ● ExamDomainResultSchema › rejects correct = 2.5
  ● ExamDomainResultSchema › rejects total = -1
  ● ExamDomainResultSchema › rejects total = "10"
  ● ExamDomainResultSchema › rejects percent = 101
  ● ExamDomainResultSchema › rejects percent = -1
  ● ExamDomainResultSchema › rejects percent = 66.7
  ● ExamDomainResultSchema › rejects domainId = ""
  ● ExamDomainResultSchema › rejects name = "  "
  ● ExamResultSchema — total, percentual, por domínio e aprovado (REGRAS 9 e 10) › accepts a result and returns it unchanged
  ● ExamResultSchema — total, percentual, por domínio e aprovado (REGRAS 9 e 10) › rejects a result without correct, pointing at the field
  ● ExamResultSchema — total, percentual, por domínio e aprovado (REGRAS 9 e 10) › rejects a result without total, pointing at the field
  ● ExamResultSchema — total, percentual, por domínio e aprovado (REGRAS 9 e 10) › rejects a result without percent, pointing at the field
  ● ExamResultSchema — total, percentual, por domínio e aprovado (REGRAS 9 e 10) › rejects a result without passed, pointing at the field
  ● ExamResultSchema — total, percentual, por domínio e aprovado (REGRAS 9 e 10) › rejects a result without byDomain, pointing at the field
  ● ExamResultSchema — total, percentual, por domínio e aprovado (REGRAS 9 e 10) › rejects correct = -1
  ● ExamResultSchema — total, percentual, por domínio e aprovado (REGRAS 9 e 10) › rejects correct = 2.5
  ● ExamResultSchema — total, percentual, por domínio e aprovado (REGRAS 9 e 10) › rejects total = -1
  ● ExamResultSchema — total, percentual, por domínio e aprovado (REGRAS 9 e 10) › rejects total = 2.5
  ● ExamResultSchema — total, percentual, por domínio e aprovado (REGRAS 9 e 10) › rejects percent = 101
  ● ExamResultSchema — total, percentual, por domínio e aprovado (REGRAS 9 e 10) › rejects percent = -1
  ● ExamResultSchema — total, percentual, por domínio e aprovado (REGRAS 9 e 10) › rejects percent = 71.5
  ● ExamResultSchema — total, percentual, por domínio e aprovado (REGRAS 9 e 10) › rejects passed = "true"
  ● ExamResultSchema — total, percentual, por domínio e aprovado (REGRAS 9 e 10) › rejects passed = 1
  ● ExamResultSchema — total, percentual, por domínio e aprovado (REGRAS 9 e 10) › rejects a byDomain item that is incomplete or out of range
Test Suites: 1 failed, 1 total
Tests:       39 failed, 15 passed, 54 total
exit=1
```

GREEN: `ExamModeSchema` (`STUDY`|`EXAM`), `ExamAnswersSchema` (id da questão -> letras), `ExamDomainResultSchema` e `ExamResultSchema` (`correct`, `total`,
`percent` 0..100, `passed`, `byDomain`). Exportados em `index.ts` com os outros dois.

```
$ npx nx test shared-contracts --skip-nx-cache --output-style=static -- exam-attempt   # GREEN
Test Suites: 1 passed, 1 total
Tests:       54 passed, 54 total
exit=0
```

Os três arquivos de contrato juntos:

```
$ npx nx test shared-contracts --skip-nx-cache --output-style=static -- exam-   # GREEN (ciclos 1 a 3)
Test Suites: 3 passed, 3 total
Tests:       141 passed, 141 total
exit=0
```

REFACTOR: nenhum.

## Ciclo 4 — fixture validado pelos contratos (`apps/web/specs/simulado-ficticio.spec.ts`)

Spec reescrito para o formato novo `{ fictitious, notice, profile, questions }`: a estrutura é validada pelos schemas; o carregador
`parseSimuladoFixture` valida ao carregar (lança `ZodError`); as regras de domínio continuam como testes, mais quatro novas (`certificationCode` igual ao
do perfil, nº de alternativas igual a `type.alternatives`, nº de corretas igual a `type.correct`, tamanho 25 em `examSizes`). RED com o JSON ainda no formato antigo:

```
$ npx nx test web --skip-nx-cache --output-style=static -- specs/simulado-ficticio   # RED
  ● fixture do simulado fictício — estrutura (validada pelos contratos Zod) › is marked as fictitious, with a visible notice
  ● fixture do simulado fictício — estrutura (validada pelos contratos Zod) › has a profile that passes ExamProfileSchema
  ● fixture do simulado fictício — estrutura (validada pelos contratos Zod) › has every question passing ExamQuestionSchema, explanation included
  ● fixture do simulado fictício — estrutura (validada pelos contratos Zod) › has a profile with guide version, domain descriptions and exam sizes
  ● fixture do simulado fictício — estrutura (validada pelos contratos Zod) › declares the question types of the profile: 4 alternatives with 1 correct, and 5 with 2
  ● fixture do simulado fictício — estrutura (validada pelos contratos Zod) › does not keep the old selectCount nor profileVersion
  ● carregador do fixture — valida estrutura ao carregar › throws when a question has no explanation
  ● carregador do fixture — valida estrutura ao carregar › throws when the profile is structurally invalid (weightPercent out of 0..100)
  ● carregador do fixture — valida estrutura ao carregar › does not check domain rules at load time: weights that do not add up to 100 still load
  ● fixture do simulado fictício — regras de domínio › has 25 questions with unique ids, and 25 is one of the exam sizes
  ● fixture do simulado fictício — regras de domínio › has a passing score between 1 and 100, and a positive duration
  ● fixture do simulado fictício — regras de domínio › has unique domain ids and weights that add up to exactly 100
  ● fixture do simulado fictício — regras de domínio › gives every domain exactly its quota of questions (weight x size / 100, no fractions)
  ● fixture do simulado fictício — regras de domínio › points every question to an existing domain and to the certification of the profile
  ● fixture do simulado fictício — regras de domínio › matches every question to a type of the profile
  ● fixture do simulado fictício — regras de domínio › has as many alternatives as type.alternatives and as many correct ones as type.correct
  ● fixture do simulado fictício — regras de domínio › uses both formats: 20 questions with 1 correct and 5 with 2 correct
Test Suites: 1 failed, 1 total
Tests:       17 failed, 2 passed, 19 total
exit=1
```

GREEN: JSON migrado (`profileVersion` -> `profile.guideVersion`; `+ description` nos 4 domínios; `+ examSizes: [25]`; cada questão ganha `certificationCode` e
`type: { alternatives, correct }` no lugar de `selectCount`; o conteúdo das questões não mudou) e carregador que faz `parse` com os contratos.

```
$ npx nx test web --skip-nx-cache --output-style=static -- specs/simulado-ficticio   # GREEN
Test Suites: 1 passed, 1 total
Tests:       19 passed, 19 total
exit=0
```

Efeito esperado da migração do JSON: o resto do web fica vermelho até o ciclo 5, porque componentes e specs ainda leem o formato antigo.
Estado real da suíte do web depois do GREEN do ciclo 4:

```
$ npx nx test web --skip-nx-cache --output-style=static   # suíte inteira do web, sem filtro (RED do ciclo 5)
  ... e mais 45 testes com falha (lista completa no terminal)
Test Suites: 4 failed, 10 passed, 14 total
Tests:       45 failed, 89 passed, 134 total
exit=1
```

REFACTOR: nenhum.

## Ciclo 5 — web usa os tipos inferidos dos contratos (`simulado-types.ts` removido)

Specs ajustados primeiro (tipos de `@studyforge/shared/contracts`, `profile.*`, `question.type.correct`), mais três testes novos: toda saída de `scoreAttempt`
(perfeita, parcial, em branco, sem questões, borda de arredondamento) passa no `ExamResultSchema`.

```
$ npx nx test web --skip-nx-cache --output-style=static -- simulado-scoring|simulado-session|simulado-screen|simulado-page   # RED
  ● SimuladoScreen — escolha do modo › shows the title, the certification, the question count and the fictitious notice
  ● SimuladoScreen — escolha do modo › offers study and exam as radios in a named group, with the study mode selected by default
  ● SimuladoScreen — escolha do modo › describes each mode through aria-describedby, the exam one with the profile time
  ● SimuladoScreen — questão › shows the progress, the domain and the statement as the name of the group, with the alternatives in the original order
  ● SimuladoScreen — questão › uses radios for a 1-correct question, with the hint "Marque 1 alternativa" linked by aria-describedby
  ● SimuladoScreen — questão › uses checkboxes for a 2-correct question and disables the other boxes once two are marked, until one is unmarked
  ... e mais 31 testes com falha (lista completa no terminal)
Test Suites: 3 failed, 1 passed, 4 total
Tests:       37 failed, 47 passed, 84 total
exit=1
```

GREEN: `simulado-scoring.ts`, `simulado-session.ts` e os componentes passam a importar `ExamQuestion`, `ExamAnswers`, `ExamMode`, `ExamResult` e `ExamDomain` dos
contratos; `ScoringInput` continua como parâmetro da função; `question.selectCount` virou `question.type.correct`; o resumo "N questões" do seletor de modo usa
`fixture.questions.length`. Um erro de tipo no `tsc` (o tipo inferido usa `string[]` mutável e o reducer declarava `readonly`) foi corrigido sem mudar o comportamento.

```
$ npx nx test web --skip-nx-cache --output-style=static -- simulado-scoring|simulado-session|simulado-screen|simulado-page   # GREEN
Test Suites: 4 passed, 4 total
Tests:       84 passed, 84 total
exit=0
```

REFACTOR: removido `apps/web/src/lib/simulado-types.ts` (`git rm`); nenhuma referência restante a `selectCount`, `SimuladoMode`, `SimuladoAnswers`, `SimuladoQuestion`,
`AttemptScore` ou `DomainScore` (conferido por `grep`).

## Verificação final

```
$ npx nx test shared-contracts --skip-nx-cache --coverage --output-style=static
Test Suites: 8 passed, 8 total
Tests:       165 passed, 165 total                    # eram 24 testes e 5 arquivos; +141
Cobertura de shared-contracts (coverage/libs/shared/contracts): statements 100%, branches 92,3%, functions 100%, lines 100%   # limite 80%
$ npx nx test web --skip-nx-cache --coverage --output-style=static
Test Suites: 14 passed, 14 total
Tests:       168 passed, 168 total                         # eram 158 testes
Cobertura do web (coverage/apps/web): statements 98,5%, branches 96,04%, functions 100%, lines 98,63%   # limite 80%
$ npm run lint       -> exit 0, 12 tarefas com sucesso (inclui enforce-module-boundaries: o web só importa shared/contracts)
$ npm run typecheck  -> exit 0, 12 tarefas com sucesso
$ npm test           -> exit 0, 12 tarefas com sucesso (total do repositório: 609 testes, eram 458)
$ npm run build      -> exit 0, 12 tarefas com sucesso
```

Contratos de geração por IA intocados: `git diff main --stat -- libs/shared/contracts` mostra só os 3 `export` novos no `index.ts` e os arquivos novos.
`next-env.d.ts` foi restaurado depois do build, não commitado.
