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

