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

