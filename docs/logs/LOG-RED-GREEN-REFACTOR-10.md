# LOG-RED-GREEN-REFACTOR-10 — Fatia 1: tela do simulado com fixture fictício (web)

Branch `feat/fatia-1-tela-simulado`. Escopo: só `apps/web`. Rota nova `/simulado`, com 25 questões de um fixture **FICTÍCIO**
(certificação, domínios, pesos, tempo e nota de corte inventados), modos estudo e prova (`docs/REGRAS_DO_PRODUTO.md`, seção 9),
pontuação tudo ou nada e resultado por domínio. A lógica de regra de negócio vive em `apps/web/src/lib/simulado-*.ts`, marcada
`TEMPORÁRIO` (exceção à regra 1 do CLAUDE.md aprovada pela autora), e sai na Fatia 3.
Saída abaixo é a real do terminal, filtrada para as linhas de resultado (nomes dos testes que falharam e totais).
Nos RED dos ciclos 2, 3 e 4 existe um esqueleto (stub) que compila e não faz nada; por isso os testes de rejeição passam no RED
(o esqueleto devolve `false` ou o estado intacto), e só os de comportamento positivo falham.

Ajustes pedidos pela autora, todos cobertos:
1. `questionTypes` no perfil do fixture, e teste de que toda questão corresponde a um tipo do perfil (ciclo 1).
2. Aprovação com inteiros (`acertos * 100 >= corte * total`), percentual arredondado só para exibir, incluindo o caso em que o
   arredondado atinge o corte e o real não (ciclo 2: 2 de 3 contra 67%; 139 de 200 contra 70%).
3. Em questão de 2 corretas não se marca mais que `selectCount`: as demais caixas ficam desabilitadas até desmarcar uma, a dica
   continua ligada por `aria-describedby`, e a pontuação mantém o excesso como erro (ciclos 2, 3 e 4).

## Ciclo 1 — fixture (`simulado-ficticio.spec.ts`)

RED com um fixture-esqueleto de 1 questão (tipos e pesos já corretos, por isso 7 testes passam):

```
$ npx nx test web --skip-nx-cache --output-style=static -- simulado-ficticio   # RED
  ● fixture do simulado fictício › has 25 questions with unique ids, matching the profile total
  ● fixture do simulado fictício › gives every domain exactly its quota of questions (weight x total / 100, no fractions)
  ● fixture do simulado fictício › has a non-empty explanation in every question
  ● fixture do simulado fictício › matches every question to a type of the profile (number of alternatives and selectCount)
  ● fixture do simulado fictício › uses both formats: 20 questions with 1 correct and 5 with 2 correct
Test Suites: 1 failed, 1 total
Tests:       5 failed, 7 passed, 12 total
exit=1
```

GREEN: fixture completo com 25 questões originais, 4 domínios (40/28/20/12 -> cotas 10/7/5/3), 20 questões de 1 correta e 5 de 2 corretas.

```
$ npx nx test web --skip-nx-cache --output-style=static -- simulado-ficticio   # GREEN
Test Suites: 1 passed, 1 total
Tests:       12 passed, 12 total
exit=0
```

REFACTOR: nenhum.

## Ciclo 2 — pontuação (`simulado-scoring.spec.ts`)

RED com `isAnswerCorrect` sempre `false` e `scoreAttempt` devolvendo zeros:

```
$ npx nx test web --skip-nx-cache --output-style=static -- simulado-scoring   # RED
  ● isAnswerCorrect — tudo ou nada › accepts the single correct alternative of a 1-correct question
  ● isAnswerCorrect — tudo ou nada › accepts a 2-correct question only when both correct alternatives are marked, in any order
  ● scoreAttempt — total, percentual e por domínio › scores a perfect attempt as 25 of 25, 100%, with every domain full
  ● scoreAttempt — total, percentual e por domínio › scores an attempt with every question blank as 0 of 25, 0%, not passed
  ● scoreAttempt — total, percentual e por domínio › splits the result by domain, in the order of the profile, with the domain names
  ● scoreAttempt — total, percentual e por domínio › counts a multiple-choice question with an excess mark as wrong inside the total
  ● scoreAttempt — aprovado ou reprovado com inteiros › passes with 18 of 25 (72%) and fails with 17 of 25 (68%) against the 70% cut
  ● scoreAttempt — aprovado ou reprovado com inteiros › passes exactly at the cut: 4 of 5 against 80%
  ● scoreAttempt — aprovado ou reprovado com inteiros › fails when the rounded percentage reaches the cut but the real value is below it: 2 of 3 against 67%
  ● scoreAttempt — aprovado ou reprovado com inteiros › fails when 139 of 200 (69.5%, shown as 70%) is compared with a 70% cut
Test Suites: 1 failed, 1 total
Tests:       10 failed, 10 passed, 20 total
exit=1
```

GREEN: `isAnswerCorrect` compara o conjunto marcado com o conjunto das corretas (falta, excesso, repetição e letra inexistente são erro);
`scoreAttempt` conta por domínio na ordem do perfil; `passed = total > 0 && correct * 100 >= passingScorePercent * total`.

```
$ npx nx test web --skip-nx-cache --output-style=static -- simulado-scoring   # GREEN
Test Suites: 1 passed, 1 total
Tests:       20 passed, 20 total
exit=0
```

REFACTOR: nenhum.

## Ciclo 3 — sessão (`simulado-session.spec.ts`)

Durante o ciclo, antes do GREEN, limpei uma linha confusa do spec e acrescentei um cenário (no estudo, marcar e confirmar só vale para a
questão atual). O RED abaixo é o final, com 31 testes. RED com um reducer que devolve o estado sem mudar:

```
$ npx nx test web --skip-nx-cache --output-style=static -- simulado-session   # RED
  ● sessão — início › starts the study mode on the first question, with no time limit
  ● sessão — início › starts the exam mode with the profile time in seconds
  ● sessão — marcar alternativas › replaces the previous mark on a 1-correct question
  ● sessão — marcar alternativas › toggles marks on a 2-correct question
  ● sessão — marcar alternativas › does not let the student mark more than selectCount: the third letter is ignored until one is unmarked
  ● sessão — modo estudo › confirms a complete answer and locks the question
  ● sessão — modo estudo › locks the answer after the feedback: marking, unmarking and confirming again change nothing
  ● sessão — modo estudo › only goes to the next question after the current one is confirmed
  ● sessão — modo estudo › goes to the result after confirming the last question, finished by the user
  ● sessão — modo prova › lets the student change an answer until the end, with no feedback
  ● sessão — modo prova › navigates freely: next, previous and jumping to any question
  ● sessão — modo prova › counts down the time, one second per tick
  ● sessão — modo prova › finishes by the user keeping the blank questions blank
  ● sessão — modo prova › sends the exam automatically when the time runs out, keeping the answers
  ● sessão — tentativa finalizada não muda › ignores every action after finishing by the user in exam mode
  ● sessão — tentativa finalizada não muda › ignores every action after finishing by timeout in exam mode
  ● sessão — tentativa finalizada não muda › ignores every action after finishing in study mode
  ● sessão — refazer e resumo › counts the blank questions
Test Suites: 1 failed, 1 total
Tests:       18 failed, 13 passed, 31 total
exit=1
```

GREEN: reducer puro (sem React) que devolve o MESMO objeto quando a ação não muda nada. Decisões minhas, dentro do que foi aprovado:
confirmar no estudo exige marcações == `selectCount`; `select` e `confirm` no estudo só valem para a questão atual.

```
$ npx nx test web --skip-nx-cache --output-style=static -- simulado-session   # GREEN
Test Suites: 1 passed, 1 total
Tests:       31 passed, 31 total
exit=0
```

Os três arquivos de lógica juntos:

```
$ npx nx test web --skip-nx-cache --output-style=static -- simulado-   # GREEN (ciclos 1 a 3)
Test Suites: 3 passed, 3 total
Tests:       63 passed, 63 total
exit=0
```

REFACTOR: nenhum.

## Ciclo 4 — telas (`simulado-screen.spec.tsx`)

RED com `SimuladoScreen` renderizando `null` (28 testes, todos falham). Antes do RED final reescrevi helpers do spec (um `mark` sem uso,
um `control` confuso, `studyThrough` que recomeçava da questão 0) e acrescentei o teste do foco no painel de confirmação de envio:

```
$ npx nx test web --skip-nx-cache --output-style=static -- simulado-screen   # RED
  ● SimuladoScreen — escolha do modo › shows the title, the certification, the question count and the fictitious notice
  ● SimuladoScreen — escolha do modo › offers study and exam as radios in a named group, with the study mode selected by default
  ● SimuladoScreen — escolha do modo › describes each mode through aria-describedby, the exam one with the profile time
  ● SimuladoScreen — questão › shows the progress, the domain and the statement as the name of the group, with the alternatives in the original order
  ● SimuladoScreen — questão › uses radios for a 1-correct question, with the hint "Marque 1 alternativa" linked by aria-describedby
  ● SimuladoScreen — questão › uses checkboxes for a 2-correct question and disables the other boxes once two are marked, until one is unmarked
  ● SimuladoScreen — questão › keeps the hint "Marque 2 alternativas" linked by aria-describedby while the boxes are disabled
  ● SimuladoScreen — questão › moves the focus to the question heading when the question changes
  ● SimuladoScreen — modo estudo › has no timer and keeps "Confirmar resposta" disabled until the answer is complete
  ● SimuladoScreen — modo estudo › shows no feedback just by marking, and shows it after confirming: correct, the explanation and the locked alternatives
  ● SimuladoScreen — modo estudo › says "Incorreta." and shows the correct alternative when the answer is wrong
  ● SimuladoScreen — modo estudo › goes to the next question and, on the last one, offers "Ver resultado"
  ● SimuladoScreen — modo estudo › keeps the focus on the same button when it turns from "Confirmar resposta" into "Próxima questão"
  ● SimuladoScreen — modo prova › shows the timer with the profile time, with no polite announcement every second
  ● SimuladoScreen — modo prova › gives no feedback and no confirm button, and lets the student change the answer
  ● SimuladoScreen — modo prova › has a question navigator that says answered or blank and marks the current one
  ● SimuladoScreen — modo prova › moves with "Próxima questão" and "Questão anterior"
  ● SimuladoScreen — modo prova › announces 5 minutes and 1 minute left in a polite region
  ● SimuladoScreen — modo prova › asks for confirmation before sending, counting the blank questions, and can go back
  ● SimuladoScreen — modo prova › moves the focus to the confirmation heading when the student asks to finish
  ● SimuladoScreen — modo prova › says "1 questão em branco" in the singular
  ● SimuladoScreen — modo prova › sends the exam automatically when the time runs out and says so
  ● SimuladoScreen — resultado › in study mode shows hits, percentage and the table by domain, with no pass/fail and no review list
  ● SimuladoScreen — resultado › builds the domain table with a caption and header cells scoped to columns and rows
  ● SimuladoScreen — resultado › in exam mode shows approved against the fictitious cut, every explanation and the correct letters
  ● SimuladoScreen — resultado › in exam mode shows not approved with every question blank, and the blank answers in the review
  ● SimuladoScreen — resultado › moves the focus to the result heading
  ● SimuladoScreen — resultado › restarts with "Refazer simulado": back to the mode choice, answers cleared, same questions
Test Suites: 1 failed, 1 total
Tests:       28 failed, 28 total
exit=1
```

GREEN: componentes `ModePicker`, `QuestionView`, `StudyFeedback`, `ExamTimer`, `QuestionNavigator`, `ResultView`, `FictitiousNotice` e o contêiner
`SimuladoScreen`, com `simulado-screen.module.css`. Passou na primeira execução; conferi que a saída não tem aviso de `act()` nem de props, e que
lint e `tsc` (app e spec) estão limpos.

```
$ npx nx test web --skip-nx-cache --output-style=static -- simulado-screen   # GREEN
Test Suites: 1 passed, 1 total
Tests:       28 passed, 28 total
exit=0
```

REFACTOR: as props `locked` e `reveal` de `QuestionView` tinham sempre o mesmo valor; ficou só `locked`. Os testes seguem verdes:

```
$ npx nx test web --skip-nx-cache --output-style=static -- simulado-   # REFACTOR
Test Suites: 4 passed, 4 total
Tests:       91 passed, 91 total
exit=0
```

## Ciclo 5 — página e cabeçalho (`simulado-page.spec.tsx`, `app-header.spec.tsx`, `novo-page.spec.tsx`)

`AppHeader` ganha a prop `current` (`'rascunhos' | 'simulado'`); "Simulados" vira link para `/simulado`; "Resultados" continua indisponível.
No RED, o arquivo `simulado-page.spec.tsx` falha como suíte (a página não existe, não entra na contagem de testes). O teste novo do
`novo-page.spec.tsx` (Rascunhos continua marcado) já passa no RED, porque o cabeçalho antigo marcava fixo: ele protege a mudança.

```
$ npx nx test web --skip-nx-cache --output-style=static -- app-header|simulado-page|novo-page   # RED
  ● AppHeader › marks Rascunhos as the current page when current is "rascunhos"
  ● AppHeader › links Simulados to /simulado and marks it as the current page when current is "simulado"
  ● AppHeader › marks no link as current when no page is given
Test Suites: 2 failed, 1 passed, 3 total
Tests:       3 failed, 6 passed, 9 total
exit=1
```

```
$ npx nx test web --skip-nx-cache --output-style=static -- app-header|simulado-page|novo-page   # GREEN
Test Suites: 3 passed, 3 total
Tests:       11 passed, 11 total
exit=0
```

REFACTOR: nenhum.

## Ciclo 6 — a raiz `/` redireciona para `/simulado` (`index.spec.tsx`)

Pedido da autora depois da abertura do PR: a raiz deixa de levar a `/rascunhos/novo` e passa a levar a `/simulado`. O teste
existente do redirecionamento (digest `NEXT_REDIRECT` com o destino) troca o destino esperado.

```
$ npx nx test web --skip-nx-cache --output-style=static -- specs/index.spec   # RED
  ● Page "/" › redirects to /simulado
Test Suites: 1 failed, 1 total
Tests:       1 failed, 1 total
exit=1
```

GREEN: `redirect('/simulado')` em `src/app/page.tsx` (e o comentário do arquivo). Também atualizei as três frases do README e do AGENT que diziam
que a raiz leva a `/rascunhos/novo`.

```
$ npx nx test web --skip-nx-cache --output-style=static -- specs/index.spec   # GREEN
Test Suites: 1 passed, 1 total
Tests:       1 passed, 1 total
exit=0
```

REFACTOR: nenhum.

## Verificação final

```
$ npx nx test web --skip-nx-cache --coverage --output-style=static
Test Suites: 14 passed, 14 total
Tests:       158 passed, 158 total          # eram 62
Cobertura do web (coverage/apps/web): statements 98,48%, branches 96,04%, functions 100%, lines 98,61%   # limite 80%
$ npm run lint       -> exit 0, 12 tarefas com sucesso
$ npm run typecheck  -> exit 0, 12 tarefas com sucesso
$ npm test           -> exit 0, 12 tarefas com sucesso
$ npm run build      -> exit 0, 12 tarefas com sucesso; /simulado consta em apps/web/.next/routes-manifest.json
$ next start -p 3055 + curl /simulado -> 200, com "Escolha o modo", o aviso FICTÍCIO, "Modo estudo", "Modo prova" e "Iniciar simulado"
```

Depois do ciclo 6: `npm run lint`, `typecheck` e `test` de novo, exit 0, 12 de 12 tarefas cada; web com 158 testes (o ciclo 6 ajustou um teste, não criou outro).

Não inspecionei a tela num navegador: a verificação de interface é por testes (jsdom) e por esta fumaça do servidor de produção.
`next-env.d.ts` foi restaurado depois do build, não commitado.
