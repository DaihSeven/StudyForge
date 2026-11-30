# LOG-RED-GREEN-REFACTOR-12 — Fatia 3: núcleo quiz (`quiz/domain`, `quiz/application`, `quiz/infra`, API e web)

Branch `feat/fatia-3-nucleo-quiz`. Escopo: contexto `quiz` (libs criadas com a skill `bounded-context-scaffolder`, com `types: []` e `...domainLayer` na lib de domínio),
com as regras que estavam nos testes do fixture e em `apps/web/src/lib` (pontuação, sessão), a escala do tempo da prova e as cotas por maior resto (ADR-008 item 3).
Decisões da autora aplicadas: D1 opção A (tentativa no servidor, repositório em memória); D2 a Fatia 3 NÃO remove `QuestionType`/`QUESTION_TYPE_RULES` de `shared/domain`
(o quiz nasce sem usá-los; a remoção é a Fatia 3b, depois da Fatia 4); D3 desempate do ADR-008; D4 minutos.

Saída abaixo é a real do terminal, filtrada para as linhas de resultado (nomes dos testes que falharam e totais). Cada RED usa um esqueleto que compila e lança
`not implemented`, para que a falha seja do comportamento e não de importação.

## Commit 1 — scaffold das libs

Sem ciclo RED/GREEN (só estrutura). Verificação: `npx nx run-many -t lint typecheck test build -p quiz-domain quiz-application quiz-infra --skip-nx-cache` -> 12 tarefas ok
(`passWithNoTests` provisório nas três libs, até haver specs).

## Ciclo 2 — perfil, formato e questão (`exam-profile`, `question-format`, `exam-question`)

```
$ npx nx test quiz-domain --skip-nx-cache --output-style=static -- exam-profile|exam-question|question-format   # RED
  ● ExamProfile › accepts a valid profile and exposes its data
  ● ExamProfile › pesos dos domínios › rejects weights that add up to 99
  ● ExamProfile › pesos dos domínios › rejects weights that add up to 101
  ● ExamProfile › pesos dos domínios › accepts weights that add up to exactly 100, in any split
  ● ExamProfile › pesos dos domínios › rejects a repeated domain id
  ● ExamProfile › pesos dos domínios › rejects a weight outside 0..100 or fractional
  ● ExamProfile › pesos dos domínios › rejects a profile without domains
  ● ExamProfile › pesos dos domínios › rejects a blank domain id, name or description
  ● ExamProfile › tamanhos e total › rejects an exam size above the real exam total
  ● ExamProfile › tamanhos e total › rejects empty examSizes, zero, negative and fractional sizes
  ● ExamProfile › tamanhos e total › accepts several sizes up to the total (25 and 65 of 65)
  ● ExamProfile › tamanhos e total › rejects a total below 1 or fractional
  ● ExamProfile › nota de corte e duração › rejects a passing score of 0
  ● ExamProfile › nota de corte e duração › rejects a passing score of 101
  ● ExamProfile › nota de corte e duração › rejects a passing score of -1
  ● ExamProfile › nota de corte e duração › rejects a passing score of 70.5
  ● ExamProfile › nota de corte e duração › accepts a passing score of 1 (limits)
  ● ExamProfile › nota de corte e duração › accepts a passing score of 100 (limits)
  ● ExamProfile › nota de corte e duração › rejects a duration of 0 minutes
  ● ExamProfile › nota de corte e duração › rejects a duration of -30 minutes
  ● ExamProfile › nota de corte e duração › rejects a duration of 1.5 minutes
  ● ExamProfile › formatos de questão (configuração do perfil, nada fixo) › rejects a profile without question formats
  ● ExamProfile › formatos de questão (configuração do perfil, nada fixo) › rejects a repeated format
  ● ExamProfile › formatos de questão (configuração do perfil, nada fixo) › rejects the invalid format {"alternatives":1,"correct":1}
  ● ExamProfile › formatos de questão (configuração do perfil, nada fixo) › rejects the invalid format {"alternatives":4,"correct":0}
  ● ExamProfile › formatos de questão (configuração do perfil, nada fixo) › rejects the invalid format {"alternatives":4,"correct":4}
  ● ExamProfile › formatos de questão (configuração do perfil, nada fixo) › rejects the invalid format {"alternatives":27,"correct":1}
  ● ExamProfile › formatos de questão (configuração do perfil, nada fixo) › rejects the invalid format {"alternatives":4.5,"correct":1}
  ● ExamProfile › formatos de questão (configuração do perfil, nada fixo) › accepts 3 alternatives with 1 correct and 6 with 3 (proves nothing is fixed at 4/1 and 5/2)
  ● ExamProfile › rejects a blank certification field or guide version
  ● ExamProfile › does not throw on invalid input: it returns an Err
  ● QuestionFormat › creates a valid format
  ● QuestionFormat › rejects {"alternatives":1,"correct":1}
  ● QuestionFormat › rejects {"alternatives":4,"correct":0}
  ● QuestionFormat › rejects {"alternatives":4,"correct":4}
  ● QuestionFormat › rejects {"alternatives":27,"correct":1}
  ● QuestionFormat › rejects {"alternatives":4.2,"correct":1}
  ● QuestionFormat › compares formats by value
  ● Test suite failed to run
Test Suites: 3 failed, 3 total
Tests:       38 failed, 38 total
```

Nota: no RED, `exam-question.spec.ts` cria o perfil no nível do módulo e o esqueleto lança, então o arquivo inteiro falha sem contar os seus 11 testes (a lista abaixo traz só os testes que chegaram a rodar).

```
$ npx nx test quiz-domain --skip-nx-cache --output-style=static -- exam-profile|exam-question|question-format   # GREEN
Test Suites: 3 passed, 3 total
Tests:       49 passed, 49 total
```

## Ciclo 3 — cotas (maior resto), escala do tempo e composição (`exam-quotas`, `exam-duration`, `exam-composition`)

```
$ npx nx test quiz-domain --skip-nx-cache --output-style=static -- exam-quotas|exam-duration|exam-composition   # RED
  ● computeDomainQuotas — maior resto, aritmética inteira (ADR-008 item 3) › Exemplo A do ADR-008: 65 questões, pesos 30/26/24/20 -> 19/17/16/13
  ● computeDomainQuotas — maior resto, aritmética inteira (ADR-008 item 3) › Exemplo B do ADR-008: 25 questões, empate de resto entre C e D, ganha o maior peso -> 9/7/6/3
  ● computeDomainQuotas — maior resto, aritmética inteira (ADR-008 item 3) › fixture fictício: 25 questões, pesos 40/28/20/12 -> 10/7/5/3 sem frações
  ● computeDomainQuotas — maior resto, aritmética inteira (ADR-008 item 3) › 65 x 24% = 15,6 resolve pelo maior resto
  ● computeDomainQuotas — maior resto, aritmética inteira (ADR-008 item 3) › returns the quotas with their domain ids, in the input order
  ● computeDomainQuotas — maior resto, aritmética inteira (ADR-008 item 3) › breaks a tie of remainder AND weight by the smallest domain code (alphabetical)
  ● computeDomainQuotas — maior resto, aritmética inteira (ADR-008 item 3) › breaks a tie of remainder by the heavier weight even if it comes last in the input
  ● computeDomainQuotas — maior resto, aritmética inteira (ADR-008 item 3) › gives extra questions to several domains when more than one is missing
  ● computeDomainQuotas — maior resto, aritmética inteira (ADR-008 item 3) › always adds up to the exam size
  ● computeDomainQuotas — maior resto, aritmética inteira (ADR-008 item 3) › is deterministic: the same input gives the same output
  ● computeDomainQuotas — maior resto, aritmética inteira (ADR-008 item 3) › accepts a zero weight (the domain gets no question)
  ● computeDomainQuotas — maior resto, aritmética inteira (ADR-008 item 3) › a single domain gets all the questions
  ● computeDomainQuotas — maior resto, aritmética inteira (ADR-008 item 3) › rejects size 0
  ● computeDomainQuotas — maior resto, aritmética inteira (ADR-008 item 3) › rejects size -3
  ● computeDomainQuotas — maior resto, aritmética inteira (ADR-008 item 3) › rejects size 2.5
  ● computeDomainQuotas — maior resto, aritmética inteira (ADR-008 item 3) › rejects weights that do not add up to 100, and no domains
  ● Test suite failed to run
  ● examDurationMinutes — escala do tempo da prova (pendência do AGENT.md) › 25 of 25 with 30 minutes is the profile time, no scaling
  ● examDurationMinutes — escala do tempo da prova (pendência do AGENT.md) › 25 of 65 with 90 minutes rounds 34,6 up to 35
  ● examDurationMinutes — escala do tempo da prova (pendência do AGENT.md) › 65 of 65 with 90 minutes is 90
  ● examDurationMinutes — escala do tempo da prova (pendência do AGENT.md) › 1 of 65 with 90 minutes rounds 1,38 up to 2
  ● examDurationMinutes — escala do tempo da prova (pendência do AGENT.md) › an exact division does not add one minute (30 x 10 / 25 = 12)
  ● examDurationMinutes — escala do tempo da prova (pendência do AGENT.md) › never returns less than 1 minute for a valid input
  ● examDurationMinutes — escala do tempo da prova (pendência do AGENT.md) › is exact with huge numbers (no floating point error)
  ● examDurationMinutes — escala do tempo da prova (pendência do AGENT.md) › rejects duration 0, size 25, total 25
  ● examDurationMinutes — escala do tempo da prova (pendência do AGENT.md) › rejects duration 30, size 0, total 25
  ● examDurationMinutes — escala do tempo da prova (pendência do AGENT.md) › rejects duration 30, size 25, total 0
  ● examDurationMinutes — escala do tempo da prova (pendência do AGENT.md) › rejects duration -30, size 25, total 25
  ● examDurationMinutes — escala do tempo da prova (pendência do AGENT.md) › rejects duration 30, size 2.5, total 25
  ● examDurationMinutes — escala do tempo da prova (pendência do AGENT.md) › rejects duration 30, size 26, total 25
Test Suites: 3 failed, 3 total
Tests:       29 failed, 29 total
```

```
$ npx nx test quiz-domain --skip-nx-cache --output-style=static -- exam-quotas|exam-duration|exam-composition   # GREEN, tentativa 1: erro de compilação TS2737 (literal BigInt não existe no target do tsconfig); corrigido com BigInt(1) na tentativa 2
  ● Test suite failed to run
    src/lib/exam-duration.ts:21:80 - error TS2737: BigInt literals are not available when targeting lower than ES2020.
Test Suites: 1 failed, 2 passed, 3 total
Tests:       26 passed, 26 total
```

```
$ npx nx test quiz-domain --skip-nx-cache --output-style=static -- exam-quotas|exam-duration|exam-composition   # GREEN, tentativa 2
Test Suites: 3 passed, 3 total
Tests:       39 passed, 39 total
```

## Ciclo 4 — pontuação movida de `apps/web/src/lib/simulado-scoring.ts` (`exam-scoring`)

Os cenários do spec do web foram portados para o domínio (tipos do domínio, perfil real em vez de domínios soltos).

```
$ npx nx test quiz-domain --skip-nx-cache --output-style=static -- exam-scoring   # RED
  ● isAnswerCorrect — tudo ou nada › accepts the single correct alternative of a 1-correct question
  ● isAnswerCorrect — tudo ou nada › rejects a wrong alternative on a 1-correct question
  ● isAnswerCorrect — tudo ou nada › rejects a blank answer
  ● isAnswerCorrect — tudo ou nada › accepts a 2-correct question only when both correct alternatives are marked, in any order
  ● isAnswerCorrect — tudo ou nada › gives no partial credit: only one of the two correct alternatives is an error
  ● isAnswerCorrect — tudo ou nada › keeps an excess mark as an error: both correct plus one wrong
  ● isAnswerCorrect — tudo ou nada › rejects one correct plus one wrong alternative
  ● isAnswerCorrect — tudo ou nada › does not count a repeated letter twice
  ● isAnswerCorrect — tudo ou nada › rejects a letter that does not exist in the question
  ● scoreAttempt — total, percentual e por domínio › scores a perfect attempt as 25 of 25, 100%, with every domain full
  ● scoreAttempt — total, percentual e por domínio › scores an attempt with every question blank as 0 of 25, 0%, not passed
  ● scoreAttempt — total, percentual e por domínio › splits the result by domain, in the order of the profile, with the domain names
  ● scoreAttempt — total, percentual e por domínio › adds up the domains to the attempt total
  ● scoreAttempt — total, percentual e por domínio › counts a multiple-choice question with an excess mark as wrong inside the total
  ● scoreAttempt — total, percentual e por domínio › ignores answers for questions that are not in the attempt
  ● scoreAttempt — total, percentual e por domínio › reports 0% and not passed when there are no questions
  ● scoreAttempt — aprovado ou reprovado com inteiros › passes with 18 of 25 (72%) and fails with 17 of 25 (68%) against the 70% cut
  ● scoreAttempt — aprovado ou reprovado com inteiros › passes exactly at the cut: 4 of 5 against 80%
  ● scoreAttempt — aprovado ou reprovado com inteiros › fails when the rounded percentage reaches the cut but the real value is below it: 2 of 3 against 67%
  ● scoreAttempt — aprovado ou reprovado com inteiros › fails when 139 of 200 (69.5%, shown as 70%) is compared with a 70% cut
Test Suites: 1 failed, 1 total
Tests:       20 failed, 1 passed, 21 total
```

```
$ npx nx test quiz-domain --skip-nx-cache --output-style=static -- exam-scoring   # GREEN
Test Suites: 1 passed, 1 total
Tests:       21 passed, 21 total
```

## Ciclo 5 — tentativa (`exam-attempt`): estudo, prova, prazo e dono (movida de `apps/web/src/lib/simulado-session.ts`)

O reducer do web virou o agregado `ExamAttempt`: as ações viram métodos que devolvem `Result` (erro tipado no lugar do "não faz nada" do reducer) e o tempo entra por parâmetro.

```
$ npx nx test quiz-domain --skip-nx-cache --output-style=static -- exam-attempt   # RED
  ● ExamAttempt — início e dono › starts a study attempt with no deadline, no answers and the guide version of the profile
  ● ExamAttempt — início e dono › starts an exam attempt with a deadline = start + scaled duration (25 of 25, 30 min -> 30 min)
  ● ExamAttempt — início e dono › scales the duration by the exam size: 25 of 65 with 90 minutes -> 35 minutes
  ● ExamAttempt — início e dono › scales a mentor exam of 5 questions: ceil(30 x 5 / 25) = 6 minutes
  ● ExamAttempt — início e dono › rejects an unknown mode
  ● ExamAttempt — início e dono › rejects a general exam whose composition does not match the quotas
  ● ExamAttempt — início e dono › rejects a non-finite start time
  ● ExamAttempt — início e dono › keeps a snapshot of the questions: changing the source list afterwards does not change the attempt
  ● ExamAttempt — início e dono › dono da tentativa (CLAUDE.md, regra 6) › a mentor attempt carries the organizationId
  ● ExamAttempt — início e dono › dono da tentativa (CLAUDE.md, regra 6) › a mentor attempt without organizationId is rejected
  ● ExamAttempt — início e dono › dono da tentativa (CLAUDE.md, regra 6) › a general attempt belongs to the student and refuses an organizationId
  ● ExamAttempt — início e dono › dono da tentativa (CLAUDE.md, regra 6) › an attempt without a student is rejected
  ● ExamAttempt — modo estudo › starts on the first question
  ● ExamAttempt — modo estudo › accepts a selection only on the current question
  ● ExamAttempt — modo estudo › replaces the letter on a 1-correct question and toggles with a limit on a 2-correct question
  ● ExamAttempt — modo estudo › rejects an unknown question and an unknown letter
  ● ExamAttempt — modo estudo › confirms only with exactly the number of letters of the format
  ● ExamAttempt — modo estudo › locks the answer after the feedback and moves to the next question
  ● ExamAttempt — modo estudo › gives no feedback before confirming, and gives the correct letters and the explanation after
  ● ExamAttempt — modo estudo › has no time limit: nothing expires, however late
  ● ExamAttempt — modo estudo › finishes only after every question is confirmed, and then shows score without pass/fail nor review
  ● ExamAttempt — modo prova › lets the student answer any question in any order and change answers freely
  ● ExamAttempt — modo prova › does not confirm nor give feedback while answering
  ● ExamAttempt — modo prova › finishes by the user and shows pass/fail and every explanation
  ● ExamAttempt — modo prova › fails with 17 of 25 against the 70% cut
  ● ExamAttempt — modo prova › prazo e envio automático › accepts an answer one millisecond before the deadline and refuses it at the deadline
  ● ExamAttempt — modo prova › prazo e envio automático › settle before the deadline returns the same attempt; at the deadline it finishes by TIMEOUT keeping the answers given
  ● ExamAttempt — modo prova › prazo e envio automático › finishing after the deadline records TIMEOUT, not USER
  ● ExamAttempt — modo prova › prazo e envio automático › after the timeout nothing else is accepted
  ● ExamAttempt — tentativa finalizada não muda (REGRAS_DO_PRODUTO, seção 10) › refuses select, confirm and finish
  ● ExamAttempt — tentativa finalizada não muda (REGRAS_DO_PRODUTO, seção 10) › is immutable: operations return new attempts and never change the original
Test Suites: 1 failed, 1 total
Tests:       31 failed, 31 total
```

```
$ npx nx test quiz-domain --skip-nx-cache --output-style=static -- exam-attempt   # GREEN
Test Suites: 1 passed, 1 total
Tests:       31 passed, 31 total
```

## Ciclo 6 — contratos HTTP da tentativa (`shared/contracts`, `exam-attempt-api.schema`)

A questão enviada ao navegador (`ExamQuestionViewSchema`) é `strict` e não tem `isCorrect` nem `explanation`. No RED, o esqueleto `z.object({})` aceita qualquer objeto e descarta os campos: falham os testes de aceitação (campos perdidos) e os de rejeição; passam por acaso só os 2 que esperam aceitar, como "o contrato não confere a aritmética".

```
$ npx nx test shared-contracts --skip-nx-cache --output-style=static -- exam-attempt-api   # RED
  ● ExamQuestionViewSchema — a questão que vai para o navegador › accepts a question view and returns it unchanged
  ● ExamQuestionViewSchema — a questão que vai para o navegador › REJECTS isCorrect on an alternative: the answer key never travels with the question
  ● ExamQuestionViewSchema — a questão que vai para o navegador › REJECTS an explanation on the question
  ● ExamQuestionViewSchema — a questão que vai para o navegador › rejects a blank statement, an empty alternatives list and a lowercase letter
  ● AttemptProgressSchema e ExamAttemptViewSchema › accepts a progress of a study attempt (no deadline) and of an exam attempt (with deadline)
  ● AttemptProgressSchema e ExamAttemptViewSchema › rejects an unknown status, a negative index and a non-integer time
  ● AttemptProgressSchema e ExamAttemptViewSchema › accepts a complete attempt view and returns it unchanged
  ● AttemptProgressSchema e ExamAttemptViewSchema › rejects a view without questions, without attemptId and with a duration below 1
  ● AttemptProgressSchema e ExamAttemptViewSchema › rejects a view whose question leaks the answer key
  ● requisições › accepts the mode STUDY and EXAM, and rejects any other
  ● requisições › requires a non-blank questionId and a single uppercase letter to select
  ● requisições › requires a non-blank questionId to confirm
  ● feedback e resultado › accepts a feedback and requires a non-blank explanation and at least one correct letter
  ● feedback e resultado › accepts the confirm response (progress + feedback)
  ● feedback e resultado › accepts an exam result with pass/fail and the review
  ● feedback e resultado › accepts a timeout and rejects an unknown finishedBy and a percent above 100
Test Suites: 1 failed, 1 total
Tests:       16 failed, 2 passed, 18 total
```

```
$ npx nx test shared-contracts --skip-nx-cache --output-style=static -- exam-attempt-api   # GREEN
Test Suites: 1 passed, 1 total
Tests:       18 passed, 18 total
```

## Ciclo 7 — use cases (`quiz/application`): início, leitura, resposta, confirmação, finalização e resultado

Testados com fakes dos ports (sem banco, sem Nest): relógio, aluno da requisição, gerador de id, fonte do exame e repositório em memória.

```
$ npx nx test quiz-application --skip-nx-cache --output-style=static -- exam-attempt.use-cases   # RED
  ● StartExamAttemptUseCase › starts a study attempt and returns a view that passes ExamAttemptViewSchema
  ● StartExamAttemptUseCase › starts an exam attempt with the deadline = now + the duration
  ● StartExamAttemptUseCase › NEVER puts isCorrect or an explanation in the view
  ● StartExamAttemptUseCase › uses an unpredictable-id port (the id comes from the generator) and the student of the request as the owner
  ● StartExamAttemptUseCase › keeps two attempts apart
  ● GetExamAttemptUseCase › returns the view of an existing attempt, with the answers marked so far
  ● GetExamAttemptUseCase › answers "not found" for an unknown id and for a malformed (blank) id
  ● GetExamAttemptUseCase › answers "not found" (same error) when the attempt belongs to another student
  ● GetExamAttemptUseCase › settles an expired exam when it is read: the view already comes FINISHED and is saved
  ● SelectAnswerUseCase › marks a letter and returns the progress
  ● SelectAnswerUseCase › passes domain errors through: out-of-turn in study, unknown letter
  ● SelectAnswerUseCase › refuses after the deadline and the attempt is finished by TIMEOUT with the answers given before
  ● ConfirmAnswerUseCase — feedback do estudo › confirms and returns the feedback with the correct letters and the explanation, valid for the contract
  ● ConfirmAnswerUseCase — feedback do estudo › refuses to confirm without the exact number of letters, and in exam mode
  ● ConfirmAnswerUseCase — feedback do estudo › does not reveal the explanation of a question before it is confirmed (not in the progress either)
  ● FinishExamAttemptUseCase e GetExamAttemptResultUseCase › finishes an exam and returns pass/fail and every explanation, valid for the contract
  ● FinishExamAttemptUseCase e GetExamAttemptResultUseCase › a study attempt can only finish after every question is confirmed; its result has no pass/fail nor review
  ● FinishExamAttemptUseCase e GetExamAttemptResultUseCase › the result is not available before the attempt is finished
  ● FinishExamAttemptUseCase e GetExamAttemptResultUseCase › a finished attempt cannot be finished again nor changed (the result stays the same)
Test Suites: 1 failed, 1 total
Tests:       19 failed, 19 total
```

```
$ npx nx test quiz-application --skip-nx-cache --output-style=static -- exam-attempt.use-cases   # GREEN
Test Suites: 1 passed, 1 total
Tests:       19 passed, 19 total
```

## Ciclo 8 — infra do quiz (`quiz/infra`): exame fictício, tentativas em memória, aluno de demonstração, relógio e UUID

O JSON do fixture foi COPIADO do web para `quiz/infra` (como `fictitious-exam.data.ts`); a remoção do original é do commit 8. As regras que eram testes do fixture agora são checadas pelo domínio ao carregar, e há testes de que um exame inconsistente falha alto.

```
$ npx nx test quiz-infra --skip-nx-cache --output-style=static -- quiz-infra|runtime-adapters|fictitious-exam|in-memory-exam   # RED
  ● QuizInfraModule — wiring ponta a ponta com o exame fictício › starts, answers, confirms and finishes a study attempt through the real adapters
  ● DemoCurrentStudent › returns the id from the SERVER variable DEMO_STUDENT_ID (trimmed)
  ● DemoCurrentStudent › does NOT read the public NEXT_PUBLIC_ variable
  ● DemoCurrentStudent › answers 503 with a clear code when the variable is undefined
  ● DemoCurrentStudent › answers 503 with a clear code when the variable is ""
  ● DemoCurrentStudent › answers 503 with a clear code when the variable is "   "
  ● UuidAttemptIdGenerator › generates a v4 UUID, different every time (unpredictable)
  ● SystemExamClock › returns the current time in milliseconds
  ● InMemoryExamAttemptRepository › saves and finds an attempt by id
  ● InMemoryExamAttemptRepository › returns null for an unknown id
  ● InMemoryExamAttemptRepository › replaces the attempt on a second save with the same id
  ● FictitiousExamSource — o exame fictício movido do web › loads a profile and 25 questions that pass the domain rules
  ● FictitiousExamSource — o exame fictício movido do web › keeps the quotas 10/7/5/3 and the formats 4/1 (20) and 5/2 (5) of the old fixture tests
  ● FictitiousExamSource — o exame fictício movido do web › loads once and returns the same data
  ● FictitiousExamSource — o exame fictício movido do web › fails loudly when the weights do not add up to 100 (domain rule)
  ● FictitiousExamSource — o exame fictício movido do web › fails loudly when a question points to an unknown domain
  ● FictitiousExamSource — o exame fictício movido do web › fails loudly when a question has a format that the profile does not list
Test Suites: 4 failed, 4 total
Tests:       17 failed, 1 passed, 18 total
```

```
$ npx nx test quiz-infra --skip-nx-cache --output-style=static -- quiz-infra|runtime-adapters|fictitious-exam|in-memory-exam   # GREEN, tentativa 1: 1 falha no teste de wiring (o token do ambiente não estava registrado no módulo, então o override não valia); corrigido na tentativa 2
  ● QuizInfraModule — wiring ponta a ponta com o exame fictício › starts, answers, confirms and finishes a study attempt through the real adapters
Test Suites: 1 failed, 3 passed, 4 total
Tests:       1 failed, 17 passed, 18 total
```

```
$ npx nx test quiz-infra --skip-nx-cache --output-style=static -- quiz-infra|runtime-adapters|fictitious-exam|in-memory-exam   # GREEN, tentativa 2
Test Suites: 4 passed, 4 total
Tests:       18 passed, 18 total
```

## Ciclo 9 — API (`apps/api`, módulo `exam-attempt`)

Testes por HTTP real (porta efêmera, sem mocks dos use cases): status, `code` de erro, contrato das respostas e o gabarito que não vaza.

```
$ npx nx test api --skip-nx-cache --output-style=static -- exam-attempt   # RED
  ● ExamAttemptController (HTTP) › POST starts an attempt: 201, a view valid for the contract and an unpredictable UUID
  ● ExamAttemptController (HTTP) › NEVER sends isCorrect or an explanation with the questions (start, read and after answering)
  ● ExamAttemptController (HTTP) › GET of an unknown attempt answers 404 ATTEMPT_NOT_FOUND
  ● ExamAttemptController (HTTP) › answers 404 (the same) when the attempt belongs to another student
  ● ExamAttemptController (HTTP) › answers 503 DEMO_STUDENT_NOT_CONFIGURED when the server variable is missing
  ● ExamAttemptController (HTTP) › PUT validates the body (lowercase letter -> 400) and maps domain errors: unknown letter 400, out of turn in study 409
  ● ExamAttemptController (HTTP) › study: marks, confirms and gets the feedback with the explanation only now; confirming without the exact letters is 409
  ● ExamAttemptController (HTTP) › exam: the result is 409 before finishing; finishing gives pass/fail and every explanation; it cannot be finished again
  ● ExamAttemptController (HTTP) › study: finishing before answering every question is 409 STUDY_INCOMPLETE
Test Suites: 1 failed, 1 total
Tests:       9 failed, 1 passed, 10 total
```

```
$ npx nx test api --skip-nx-cache --output-style=static -- exam-attempt   # GREEN
Test Suites: 1 passed, 1 total
Tests:       10 passed, 10 total
```

## Ciclo 10 — web: cliente HTTP da tentativa (`apps/web/src/lib/exam-attempt-client.ts`)

O web passa a falar com a API pelo proxy do Next e a validar cada resposta com os contratos. Sem regra de negócio no cliente.

```
$ npx nx test web --skip-nx-cache --output-style=static -- exam-attempt-client   # RED
  ● createExamAttemptClient › start: POSTs the mode to /api/exam-attempts and returns the view validated by the contract
  ● createExamAttemptClient › select: PUTs questionId and letter to /:id/answers
  ● createExamAttemptClient › confirm, finish, read and result use the right method and path
  ● createExamAttemptClient › encodes the attempt id in the path
  ● createExamAttemptClient › turns an API error into { ok: false } with the status, the code and the message of the API
  ● createExamAttemptClient › turns a network failure into API_UNAVAILABLE
  ● createExamAttemptClient › turns a 5xx without the API JSON (the Next proxy answering) into API_UNAVAILABLE
  ● createExamAttemptClient › turns a 4xx without JSON into a generic HTTP_ code
  ● createExamAttemptClient › rejects a response that does not match the contract (INVALID_RESPONSE), including a question that leaks isCorrect
Test Suites: 1 failed, 1 total
Tests:       9 failed, 9 total
```

```
$ npx nx test web --skip-nx-cache --output-style=static -- exam-attempt-client   # GREEN
Test Suites: 1 passed, 1 total
Tests:       9 passed, 9 total
```

## Ciclo 11 — web: a tela do simulado consome a API pelos contratos (`simulado-screen`)

O spec da tela foi reescrito com um dublê da API (`specs/helpers/fake-exam-api.ts`, só no teste). O RED roda contra a tela ANTIGA (fixture local, sem `fetchImpl`): ela ainda não fala com a API.

```
$ npx nx test web --skip-nx-cache --output-style=static -- simulado-screen   # RED
  ● SimuladoScreen — escolha do modo › starts the attempt by POSTing the chosen mode and shows the first question
  ● SimuladoScreen — escolha do modo › shows an alert and stays on the mode choice when the API is unreachable, and lets the student try again
  ● SimuladoScreen — escolha do modo › shows the message of the API when it answers with an error (e.g. 503 without the demo student)
  ● SimuladoScreen — questão › shows the progress, the domain, the certification and the alternatives in the original order
  ● SimuladoScreen — questão › uses radios for a 1-correct question with the hint "Marque 1 alternativa" linked by aria-describedby
  ● SimuladoScreen — questão › uses checkboxes for a 2-correct question and disables the others once two are marked, until one is unmarked
  ● SimuladoScreen — questão › sends each mark to the API and shows what the server says is marked
  ● SimuladoScreen — questão › shows an alert and keeps the previous marks when the API fails on a mark
  ● SimuladoScreen — questão › moves the focus to the question heading when the question changes
  ● SimuladoScreen — modo estudo › has no timer and keeps "Confirmar resposta" disabled until the answer is complete
  ● SimuladoScreen — modo estudo › shows no answer key nor explanation before confirming: nothing from the server carries it
  ● SimuladoScreen — modo estudo › after confirming shows "Correta.", the correct letters and the explanation from the server, and locks the alternatives
  ● SimuladoScreen — modo estudo › says "Incorreta." and shows the correct alternative when the answer is wrong
  ● SimuladoScreen — modo estudo › goes to the next question and, on the last one, offers "Ver resultado"
  ● SimuladoScreen — modo estudo › keeps the focus on the same button when it turns from "Confirmar resposta" into "Próxima questão"
  ● SimuladoScreen — modo prova › shows the timer from the server deadline, ticking down without a polite announcement every second
  ● SimuladoScreen — modo prova › announces 5 minutes and 1 minute left in a polite region
  ● SimuladoScreen — modo prova › gives no feedback and no confirm button, and lets the student change the answer
  ● SimuladoScreen — modo prova › has a navigator that says answered or blank and moves between questions without calling the API
  ● SimuladoScreen — modo prova › asks for confirmation before sending, counting the blank questions in the plural and in the singular, and can go back
  ● SimuladoScreen — modo prova › asks the API to finish when the time runs out, and says that it was sent automatically
  ● SimuladoScreen — resultado › in study mode shows hits, percentage and the table by domain, with no pass/fail and no review list
  ● SimuladoScreen — resultado › in exam mode shows approved, the review with every explanation and the correct letters
  ● SimuladoScreen — resultado › in exam mode shows not approved with every question blank
  ● SimuladoScreen — resultado › moves the focus to the result heading, and "Refazer simulado" goes back to the mode choice with a new attempt
  ● SimuladoScreen — resultado › shows an alert when finishing fails and keeps the student on the questions
Test Suites: 1 failed, 1 total
Tests:       26 failed, 3 passed, 29 total
```

## Ciclo 11a — a visão da tentativa traz os domínios (id e nome)

A tela mostra "Domínio: nome" em cada questão; a questão só tem `domainId`. Teste novo no contrato, RED, depois o schema e o mapper.

```
$ npx nx test shared-contracts --skip-nx-cache --output-style=static -- exam-attempt-api   # RED
  ● AttemptProgressSchema e ExamAttemptViewSchema › accepts a complete attempt view and returns it unchanged
  ● AttemptProgressSchema e ExamAttemptViewSchema › requires the domains (id and name) to show the domain of each question
Test Suites: 1 failed, 1 total
Tests:       2 failed, 17 passed, 19 total
```

```
$ npx nx test shared-contracts --skip-nx-cache --output-style=static -- exam-attempt-api   # GREEN
Test Suites: 1 passed, 1 total
Tests:       19 passed, 19 total
```

```
$ npx nx test quiz-application --skip-nx-cache --output-style=static -- use-cases   # GREEN (mapper e spec da aplicação)
Test Suites: 1 passed, 1 total
Tests:       19 passed, 19 total
```

```
$ npx nx test web --skip-nx-cache --output-style=static -- simulado-screen|exam-attempt-client   # GREEN, tentativa 1: 3 falhas por erro do próprio spec (ver nota abaixo)
  ● SimuladoScreen — modo prova › asks for confirmation before sending, counting the blank questions in the plural and in the singular, and can go back
  ● SimuladoScreen — resultado › in study mode shows hits, percentage and the table by domain, with no pass/fail and no review list
  ● SimuladoScreen — resultado › in exam mode shows approved, the review with every explanation and the correct letters
Test Suites: 1 failed, 1 passed, 2 total
Tests:       3 failed, 35 passed, 38 total
```


Nota: na tentativa 1, 3 testes falharam por erro do PRÓPRIO spec (marcava a questão 2 e 3 sem navegar até elas; um `getByText` achava dois domínios com "2 de 2"). Corrigidos no spec, sem mexer na tela; tentativa 2 abaixo.

```
$ npx nx test web --skip-nx-cache --output-style=static -- simulado-screen|exam-attempt-client   # GREEN, tentativa 2
Test Suites: 2 passed, 2 total
Tests:       38 passed, 38 total
```

## Fechamento da Fatia 3 — verificação final (2026-11-30)

Comandos e resultado reais:

```
$ npx nx run-many -t lint typecheck test build --skip-nx-cache      # 14 projetos, 0 erros de lint
  Successfully ran targets lint, typecheck, test, build for 14 projects
$ npm run test:cov                                                  # o comando do CI; limiares de 80% respeitados
  exit 0
  Testes: shared-domain 26, shared-contracts 184, shared-prisma 5, import-domain 44, identity-domain 23, import-application 34,
          identity-infra 6, import-infra 112, quiz-domain 140, quiz-application 19, quiz-infra 18, api 36, web 105 (total 752)
  Cobertura (statements / branches): quiz-domain 98,1 / 95,56; quiz-application 98,78 / 91,17; quiz-infra 100 / 93,75;
          shared-contracts 100 / 92,3; api 100 / 95,83; web 96,09 / 92,36
```

Ponta a ponta com a API e o web de verdade (`DEMO_STUDENT_ID=aluno-demo PORT=3333 npx nx serve api` + `npx nx dev web`), por `curl` no proxy do web
(`http://localhost:3000/api/exam-attempts`): `/simulado` responde 200 com "Escolha o modo" e o aviso FICTÍCIO; `POST` inicia uma prova com 25 questões,
30 minutos e prazo 1800 s à frente, sem `isCorrect` nem explicação na resposta; `PUT` marca a letra; `GET .../result` antes de finalizar dá 409
`ATTEMPT_NOT_FINISHED`; `POST .../finish` devolve o resultado (1 de 25, 4%, não aprovado, 25 itens de revisão); finalizar de novo dá 409
`ATTEMPT_FINISHED`; id desconhecido dá 404 `ATTEMPT_NOT_FOUND`. NÃO foi aberta a tela num navegador (só a resposta HTML do servidor e os testes de componente).

O que NÃO foi feito nesta fatia, por decisão da autora: a remoção de `QuestionType` e `QUESTION_TYPE_RULES` de `shared/domain` (Fatia 3b, depois da Fatia 4).
Verificação de que o quiz nasce sem eles: `grep -rn "QuestionType\|QUESTION_TYPE_RULES\|SINGLE_CHOICE\|MULTIPLE_CHOICE" libs/quiz` não encontra nada.
