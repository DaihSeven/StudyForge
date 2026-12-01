# LOG-RED-GREEN-REFACTOR-13 — resultado do modo prova mostra a nota de corte

Branch `feat/resultado-nota-de-corte`. O "Aprovado" ou "Não aprovado" continua como está. Passa a vir também a nota de corte da prova (ex.: "Nota de corte: 70%"),
do servidor, pelo contrato. `docs/REGRAS_DO_PRODUTO.md` não foi tocado (o veredito continua, seção 9).
Decisão de desenho: `passingScorePercent` é `null` no modo estudo, como `passed` e `review` (o estudo não tem veredito, então não mostra a nota de corte).
Saída abaixo é a real do terminal, filtrada. Cada ciclo escreve o teste primeiro e roda o RED; os testes usam `toMatchObject`/`toEqual` para falhar por comportamento, não por tipo.

## Ciclo 1 — domínio (`AttemptOutcome.passingScorePercent`)

```
$ npx nx test quiz-domain --skip-nx-cache --output-style=static -- exam-attempt   # RED
  ● ExamAttempt — modo estudo › finishes only after every question is confirmed, and then shows score without pass/fail nor review
  ● ExamAttempt — modo prova › finishes by the user and shows pass/fail and every explanation
  ● ExamAttempt — modo prova › shows the passing score of the profile together with the verdict, also when the exam ends by TIMEOUT
  ● ExamAttempt — modo prova › shows the passing score of the profile in use (not a fixed number)
Test Suites: 1 failed, 1 total
Tests:       4 failed, 29 passed, 33 total
```

```
$ npx nx test quiz-domain --skip-nx-cache --output-style=static -- exam-attempt   # GREEN
Test Suites: 1 passed, 1 total
Tests:       33 passed, 33 total
```

## Ciclo 2 — contrato (`ExamAttemptResultSchema.passingScorePercent`)

```
$ npx nx test shared-contracts --skip-nx-cache --output-style=static -- exam-attempt-api   # RED
  ● feedback e resultado › accepts an exam result with pass/fail and the review
  ● feedback e resultado › requires passingScorePercent (it may be null, but not missing) and keeps it as an integer percent from 0 to 100
Test Suites: 1 failed, 1 total
Tests:       2 failed, 18 passed, 20 total
```

```
$ npx nx test shared-contracts --skip-nx-cache --output-style=static -- exam-attempt-api   # GREEN
Test Suites: 1 passed, 1 total
Tests:       20 passed, 20 total
```


## Ciclo 3 — aplicação e API (`toResult` e `/api/exam-attempts/:id/finish`)

No RED da aplicação o mapper nem compila: o tipo do contrato já exige `passingScorePercent` (efeito esperado do ciclo 2). A falha é a do tipo, depois a do comportamento.

```
$ npx nx test quiz-application --skip-nx-cache --output-style=static -- use-cases   # RED (aplicação)
  ● Test suite failed to run
    src/lib/mappers/attempt.mapper.ts:38:3 - error TS2741: Property 'passingScorePercent' is missing in type '{ mode: ExamMode; finishedBy: FinishedBy; correct: number; total: number; percent: number; passed: boolean | null; byDomain: { domainId: string; name: string; correct: number; total: number; percent: number; }[]; review: { ...; }[] | null; }' but required in type '{ mode: "STUDY" | "EXAM"; finishedBy: "USER" | "TIMEOUT"; correct: number; total: number; percent: number; passed: boolean | null; passingScorePercent: number | null; byDomain: { domainId: string; name: string; correct: number; total: number; percent: number; }[]; review: { ...; }[] | null; }'.
Test Suites: 1 failed, 1 total
Tests:       0 total
```

```
$ npx nx test api --skip-nx-cache --output-style=static -- exam-attempt   # RED (API, por HTTP)
  ● ExamAttemptController (HTTP) › exam: the result is 409 before finishing; finishing gives pass/fail and every explanation; it cannot be finished again
Test Suites: 1 failed, 1 total
Tests:       1 failed, 9 passed, 10 total
```

```
$ npx nx test quiz-application --skip-nx-cache --output-style=static -- use-cases   # GREEN (aplicação)
Test Suites: 1 passed, 1 total
Tests:       19 passed, 19 total
```

```
$ npx nx test api --skip-nx-cache --output-style=static -- exam-attempt   # GREEN (API, por HTTP)
Test Suites: 1 passed, 1 total
Tests:       10 passed, 10 total
```


## Ciclo 4 — web: a tela mostra "Nota de corte: N%" no resultado da prova

O web não calcula nem guarda a nota de corte: mostra o que o servidor mandou. A fixture do cliente e o dublê da API passam a trazer o campo (o contrato o exige).

```
$ npx nx test web --skip-nx-cache --output-style=static -- simulado-screen|exam-attempt-client   # RED
  ● SimuladoScreen — resultado › shows the passing score that the SERVER sent, not a fixed one (85% here), next to the verdict
  ● SimuladoScreen — resultado › shows the passing score also when the exam is sent automatically by timeout
  ● SimuladoScreen — resultado › in exam mode shows approved, the review with every explanation and the correct letters
  ● SimuladoScreen — resultado › in exam mode shows not approved with every question blank
Test Suites: 1 failed, 1 passed, 2 total
Tests:       4 failed, 36 passed, 40 total
```

```
$ npx nx test web --skip-nx-cache --output-style=static -- simulado-screen|exam-attempt-client   # GREEN
Test Suites: 2 passed, 2 total
Tests:       40 passed, 40 total
```

## Fechamento — verificação (2026-12-01)

```
$ npx nx run-many -t lint typecheck --skip-nx-cache     # 14 projetos, 0 erros
$ npx nx run-many -t test --skip-nx-cache               # 14 projetos; quiz-domain 142, shared-contracts 185, web 107 (mais 3 testes de tela, 2 de contrato, 2 de domínio)
$ npx nx run-many -t build --skip-nx-cache              # 14 projetos
```

Observação: rodar `lint typecheck test build` JUNTOS no mesmo comando falha no `web:typecheck` com `TS6053: File '.../apps/web/.next/types/...' not found`. É uma
corrida entre o `typecheck` (lê `.next/types`) e o `build` (recria `.next`) do web, que rodam em paralelo; não tem relação com esta mudança. O `web:typecheck` passa
sozinho e com `lint typecheck` juntos. Não investiguei a correção (o CI roda cada job em separado).
O `REGRAS_DO_PRODUTO.md` não foi alterado.
