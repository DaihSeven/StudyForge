# AGENT.md

Instruções operacionais para qualquer agente de codificação (Claude Code, ou
outro) que trabalhe neste repositório. Este arquivo foca em *como executar
tarefas* no repositório; para regras de arquitetura e domínio, ver `CLAUDE.md`
e `README.md`.

As regras de produto estão em `docs/REGRAS_DO_PRODUTO.md`, que tem precedência
em conflitos de produto e **não pode ser alterado por nenhuma sessão sem
aprovação explícita da autora**. Este arquivo não repete essas regras.

**Núcleo do simulado (Fatia 3).** O contexto `quiz` existe (`libs/quiz/{domain,application,infra}`, tags `scope:quiz`).
Em `quiz/domain` (TypeScript puro, com `types: []` e `...domainLayer`): `ExamProfile` (pesos somam 100, tamanhos, corte,
formatos), `QuestionFormat` (alternativas e corretas, sem valor fixo), `ExamQuestion`, cotas por maior resto com o
desempate do ADR-008 item 3, escala do tempo da prova, pontuação tudo ou nada e o agregado `ExamAttempt` (modos estudo e
prova, prazo, envio automático, dono em dois tipos: do mentor com `organizationId`, geral do aluno sem organização).
O quiz **não usa** `QuestionType` nem `QUESTION_TYPE_RULES`. Os arquivos temporários de `apps/web/src/lib`
(`simulado-scoring.ts`, `simulado-session.ts`, `simulado-fixture.ts` e o JSON) **saíram**: a tentativa vive no servidor
(persistida no PostgreSQL pelo `PrismaExamAttemptRepository`; reiniciar a API não perde as tentativas) e o web fala com `/api/exam-attempts` pelo proxy do Next,
validando cada resposta com os contratos de `shared/contracts` (`exam-attempt-api.schema`). **A questão enviada ao
navegador nunca leva `isCorrect` nem explicação antes da hora**: o gabarito só sai no feedback do estudo ou no resultado.
O simulado fictício da Fatia 1 a 3 **saiu na Fatia 5**: o `/simulado` agora usa o perfil dos guias e o banco geral (ver o parágrafo "Banco geral e sorteio (Fatia 5)").

**Guias e perfis de prova (Fatia 4, `docs/REGRAS_DO_PRODUTO.md`, seção 5).** Cada prova tem um guia em Markdown em `docs/certificacoes/`, um arquivo por prova
(`<provedor>-<codigo>.md` em minúsculas, ex.: `aws-clf-c02.md`), no formato do `_modelo.md` (tabelas com coluna **Origem** em todas as linhas: `guia oficial` ou
`decisão da autora: <motivo>`). Peças: `parseGuideMarkdown` (`quiz/infra`, função pura, devolve todos os erros com arquivo e linha, sem biblioteca nova),
`FileSystemGuideSource`, `LoadGuidesUseCase` (cada perfil passa por `ExamProfile.create`), `GuideRouter` (`quiz/domain`: um guia por código, código normalizado, nome do
arquivo = provedor + código) e `GET /api/certifications` e `GET /api/certifications/:code` (só leitura). O build copia `docs/certificacoes/*.md` para
`dist/apps/api/guias/` e a API lê de lá na subida (`GUIDES_DIR` troca a pasta); **guia inválido ou pasta ilegível impede a API de subir**, com a lista de problemas.
Pasta sem guia real sobe com aviso. Só a versão atual do guia fica no arquivo. A nota de corte é um percentual (conversão da pontuação oficial: decisão da autora,
registrada na Origem); o campo "Pontuação oficial de aprovação" (texto livre) e o provedor do guia aparecem ao lado dela no resultado da prova (`Nota de corte: 70%
(baseada na pontuação oficial de AWS: 700 de 1.000).`), vindos do servidor.
Quem consome o perfil fora do quiz (importação, IA por domínio, Fatia 3b) o receberá pelo contrato `ExamProfile`, nunca importando `quiz`. Validar um guia: ver `docs/certificacoes/README.md`.

**Banco geral e sorteio (Fatia 5, `docs/REGRAS_DO_PRODUTO.md`, seções 4, 8 e 10; ADR-008 nos pontos que o ADR-011 manteve).** O banco geral é **Prisma/PostgreSQL**
(`question_bank_questions` e `question_bank_alternatives`, migration `20261201120000_create_question_bank`), recurso da plataforma, **sem `organizationId`**; só guarda questão
aprovada (`approvedAt`) e o formato vem das contagens do perfil (`alternativesCount`, `correctCount`), não do enum `QuestionType`. Port `QuestionBank` em `quiz/application`;
`PrismaQuestionBank` é o adaptador real; `InMemoryQuestionBank` (`quiz/infra`) existe **só para testes** e nenhum módulo o liga. O sorteio é a função pura
`drawExamQuestionIds` (`quiz/domain`, aleatoriedade injetada por `RandomSource`): cotas pelo maior resto, **recusa com todos os domínios que faltam** (`InsufficientQuestionsError`,
cada um com a sua falta; nunca completa com outro domínio), preferência por questões ainda não vistas e complemento só com vistas do mesmo domínio. `StartGeneralExamUseCase`
recebe `{ certificationCode, size, mode }`, usa o perfil do `GuideRouter`, só questões da **versão atual do guia**, e a tentativa guarda o snapshot das questões.
"Visto" = a questão está no snapshot de alguma tentativa iniciada do aluno, na certificação (`AttemptHistorySeenQuestions` sobre `ExamAttemptRepository.listByStudent`):
**como as tentativas são persistidas, o "visto" dura além de um restart da API** (só a implementação do repositório mudou; `AttemptHistorySeenQuestions` é a mesma). `POST /api/exam-attempts` responde 404 `CERTIFICATION_NOT_FOUND`, 400 `SIZE_NOT_OFFERED` e
409 `INSUFFICIENT_DOMAIN_QUESTIONS` (com `shortages`). A tela `/simulado` escolhe certificação, tamanho (do perfil) e modo; o aviso de exame fictício saiu.
**Só o admin altera o banco**: não há rota HTTP de escrita (o upload pela tela é a Fatia 6, depende do Marco 3.2). A carga é o CLI
`node dist/apps/api/load-bank.js <arquivo.json> [--apply]` (segundo entry do webpack da api; `LoadQuestionBankUseCase` em `quiz/application`): **dry-run por padrão**, `--apply` é a
aprovação do admin (o arquivo é a revisão; ver `docs/certificacoes/README.md`), questão inválida não barra as válidas e volta com posição e motivo, reimportar o mesmo `id` atualiza;
códigos de saída 0, 1 (houve rejeitadas) e 2 (uso ou arquivo). **Questões reais nunca entram no repositório (é público)**: ficam em `dados-privados/` (ignorada pelo Git). Exemplo fictício:
`docs/exemplos/banco-geral/` (guia FIC-01 e 16 questões; usar com `GUIDES_DIR` apontando para a pasta `guias/` dele).

**Tentativas persistidas (`docs/REGRAS_DO_PRODUTO.md`, seções 5, 8, 10 e 11).** As tentativas de simulado ficam no PostgreSQL (tabela `exam_attempts`, migration
`20261209120000_create_exam_attempts`), pelo `PrismaExamAttemptRepository` (`quiz/infra`) atrás do port `ExamAttemptRepository`; `InMemoryExamAttemptRepository` existe **só para testes**
e nenhum módulo o liga. Reiniciar a API não perde tentativas nem zera o "visto". O **snapshot** do perfil e das questões fica em colunas JSON da própria tentativa (`profileSnapshot`,
`questionsSnapshot`), **sem FK** para o banco geral: editar ou apagar uma questão do banco não muda um resultado antigo. `guideVersion` guarda a versão do guia/perfil da tentativa.
O dono tem **dois tipos explícitos** (`ownerKind`): `GENERAL` (do aluno, `organizationId` NULL) e `MENTOR` (`organizationId` obrigatório). Isso é garantido por `CHECK` no banco
(o simulado do mentor ainda **não existe**; o modelo só está preparado). Outros `CHECK`: `finishedAt` e `finishedBy` juntos, e prazo só na prova. **Tentativa finalizada não muda**: o agregado já
impede, e o repositório grava com `WHERE finishedAt IS NULL` (regravar o mesmo estado finalizado não faz nada; qualquer outro lança `AttemptAlreadyFinishedError`). O agregado ganhou
`ExamAttempt.restore(state)` para reidratar uma tentativa gravada (revalida as invariantes; não altera nenhuma outra operação). `deleteByStudent` existe só no repositório (exclusão
de conta, seção 10); **não há use case nem endpoint de exclusão de conta** (vem com o Marco 3.2, junto com a FK em "Pendências do simulado"). Duas gravações simultâneas na mesma tentativa: vale
a última. `listByStudent` lê as tentativas inteiras (JSON) para calcular o "visto"; com muitas tentativas por aluno, uma tabela de questões vistas seria a melhoria.
**Aplicar a migration (o autor faz, depois do merge; nenhuma sessão de IA aplica no banco do `DATABASE_URL`):** `npx prisma migrate status` (deve listar `20261209120000_create_exam_attempts` como pendente),
`npx prisma migrate deploy`, `npx prisma migrate status` (em dia). Sem a migration, `POST /api/exam-attempts` falha ao gravar a tentativa. A migration só cria tabela, enums e índices (não altera as anteriores).

**Escala do tempo da prova (implementada na Fatia 3).** Em minutos, `ceil(tempo do perfil × tamanho do simulado ÷
total de questões da prova real)`, em aritmética inteira (`examDurationMinutes`, `quiz/domain`).

**Risco aceito até o Marco 3.2 (simulado sem autenticação).** Não há login. O aluno da tentativa geral é um **id de aluno
de demonstração** na variável de ambiente **do servidor** `DEMO_STUDENT_ID` (nunca `NEXT_PUBLIC_*`: o navegador não escolhe
nem vê quem é o aluno). Sem a variável, as rotas respondem 503 `DEMO_STUDENT_NOT_CONFIGURED` e a API avisa na subida. O id da
tentativa é um **UUID v4 imprevisível**, e tentativa de outro aluno responde 404, igual a inexistente. Qualquer cliente que
alcance a API age como esse aluno e o id da tentativa é a única barreira. Mesmo padrão do ADR-010 item 11: **não expor a API
publicamente antes do Marco 3.2.**

**Pendências do simulado (decisões da autora, não implementadas).**
- **Fatia 3b — remover `QuestionType` e `QUESTION_TYPE_RULES` de `shared/domain` (4 alternativas com 1 correta e 5 com 2):
  acontece DEPOIS da Fatia 4**, porque depende da fonte de perfil que a Fatia 4 cria (entregue: o `GuideRouter` e `GET /api/certifications/:code`; a 3b já pode usá-la). Até lá, o contexto `import`, os
  contratos de geração por IA (`generated-draft-question`, `generation-events`, `generate-draft-questions`,
  `create-draft-question`, `question-type-choices`) e o Prisma (enum `QuestionType` e coluna `draft_questions.type`) **ficam
  como estão**. Impacto mapeado: `DraftQuestion` e a validação do import, o use case de geração, o prompt e a tool do Groq,
  o mock, a tela do mentor (`generate-drafts-screen`), e uma migração que troca o enum por colunas de formato com
  preenchimento das linhas existentes.
- ~~**Versão do guia na questão**~~ **(resolvida na Fatia 5).** O banco guarda `guideVersion` em cada questão (a versão do guia contra a qual
  ela foi validada na carga) e o sorteio só usa as questões da **versão atual do perfil**. Quando o guia mudar de versão, as questões da versão antiga deixam de ser
  sorteadas até o admin recarregá-las (ou revisá-las) contra o guia novo; não há mapeamento automático de domínios entre versões. A tentativa guarda o `guideVersion` do perfil em que foi feita.
- ~~**Persistência das tentativas**~~ **(resolvida; branch `feat/persistir-tentativas`).** Ver o parágrafo "Tentativas persistidas" abaixo.
- **Marco 3.2 — FK das tentativas para `users` (pendência registrada).** `exam_attempts.studentId` não tem FK porque o aluno de demonstração (`DEMO_STUDENT_ID`)
  não é um `User`. Quando houver login, uma **migration própria** adiciona a FK `exam_attempts.studentId -> users.id` com `ON DELETE CASCADE`, e a exclusão da conta
  passa a remover as tentativas pelo banco (REGRAS_DO_PRODUTO, seção 10). Antes disso, as linhas do aluno de demonstração precisam existir como `User` ou ser migradas.

`AGENT.md` complementa o `CLAUDE.md`. Em caso de conflito, as decisões
específicas registradas no `CLAUDE.md` e no `README.md` prevalecem.

## 1. Estado atual do repositório

O projeto está na **Etapa 2 — Primeiro artefato**, com os **Marcos 2.1–2.5**
concluídos e o contexto `identity` scaffoldado (domínio completo com 21 testes;
application e infra com o `UserRepository` (`findById`, `findByEmail`, `save`), o `PrismaUserRepository` e o model `User`;
restante de application/infra do `identity` ainda por fazer). Existe hoje:

- monorepo Nx 23 com 14 projetos
- `apps/api` (NestJS 11): ZodValidationPipe, POST /api/draft-questions endpoint com validação Zod, o módulo `exam-attempt` (`/api/exam-attempts`: iniciar com certificação, tamanho e modo, ler, responder, confirmar, finalizar e resultado), o CLI de carga do banco geral (`dist/apps/api/load-bank.js`) e o módulo `certifications` (`/api/certifications`: lista e perfil de cada guia)
- `apps/web` (Next.js 16, App Router, `--webpack`): tela do mentor `/rascunhos/novo` e tela do simulado `/simulado` (a raiz `/` redireciona para `/simulado`), que consome a API `/api/certifications` e `/api/exam-attempts` (certificação, tamanho do perfil e modo; questões sorteadas do banco geral; sem regra de negócio na tela); só consome `shared/contracts` e fala com a API pelo proxy (`rewrites`) do Next
- **shared (kernel)**:
  - `libs/shared/domain`: EntityId, OrganizationId, Result, DomainError, Alternative, QuestionType, regras por tipo
  - `libs/shared/contracts`: Zod schemas (CreateDraftQuestionCommandSchema; geração por IA; simulado: `ExamProfileSchema`, `ExamQuestionSchema`, `ExamAnswersSchema`, `ExamModeSchema`, `ExamResultSchema` e, na Fatia 3, os contratos HTTP da tentativa em `exam-attempt-api.schema`; só estrutura)
  - `libs/shared/prisma`: PrismaService centralizado (Prisma 7.10 + pg adapter)
- **import context** (Marcos 2.2–2.5):
  - `libs/import/domain`: DraftQuestion, Alternative, regras de validação
  - `libs/import/application`: CreateDraftQuestionUseCase, ports (IdGenerator, DraftQuestionRepository)
  - `libs/import/infra`: CryptoIdGeneratorAdapter, PrismaDraftQuestionRepository, ImportInfraModule
- **quiz context** (Fatia 3):
  - `libs/quiz/domain`: `ExamProfile`, `QuestionFormat`, `ExamQuestion`, cotas, sorteio (`drawExamQuestionIds`), escala do tempo, pontuação, `ExamAttempt` e `GuideRouter` (sem `QuestionType`)
  - `libs/quiz/application`: use cases `StartGeneralExam`, `LoadQuestionBank`, `GetExamAttempt`, `SelectAnswer`, `ConfirmAnswer`, `FinishExamAttempt`, `GetExamAttemptResult`, de guias e certificações, e ports (repositório das tentativas, banco de questões, questões vistas, aleatoriedade, relógio, gerador de id, aluno da requisição)
  - `libs/quiz/infra`: `PrismaExamAttemptRepository` (tentativas) e `InMemoryExamAttemptRepository` (só testes), `PrismaQuestionBank`, `InMemoryQuestionBank` (só testes), `AttemptHistorySeenQuestions`, aleatoriedade (`crypto`), UUID, relógio do sistema, aluno de demonstração (`DEMO_STUDENT_ID`), guias (parser, fonte em disco) e `QuizInfraModule`
- **identity context** (Marco 2.6, novo):
  - `libs/identity/domain`: User, Organization, Membership, MembershipRole (23 testes, sem organizationId em User)
  - `libs/identity/application`: port `UserRepository` e `DuplicateEmailError` (use-cases/ ainda vazio)
  - `libs/identity/infra`: `PrismaUserRepository` (ainda não registrado no `IdentityInfraModule`, que segue vazio)
- Prisma 7.10 com schema: models User, DraftQuestion (com alternativas compostas), Alternative, QuestionBankQuestion, QuestionBankAlternative e ExamAttemptRecord (`exam_attempts`)
- Migrações criadas: 20261001231755_init, 20261109190000_create_users, 20261201120000_create_question_bank, 20261209120000_create_exam_attempts
- ESLint: regras scope (shared, import, identity, api, web) e type (domain, application, infra, contracts)
- 1090 testes unitários, todos sem banco (shared-domain 26, shared-contracts 205, shared-prisma 5, import-domain 44, identity-domain 23, import-application 34, identity-infra 6, import-infra 112, quiz-domain 205, quiz-application 81, quiz-infra 155, api 63, web 131), medidos em 2026-12-09 na branch `feat/persistir-tentativas`; cobertura (statements/branches) de `quiz-domain` 98,42%/94,32%, `quiz-application` 98,36%/95,65%, `quiz-infra` 99,52%/91,87%, `shared-contracts` 100%/92,3%, `api` 100%/96,87% e `web` 96,06%/92,41% (esta última da Fatia 5, não remedida) (o CLI `apps/api/src/load-bank.ts` fica fora da cobertura, como o `main.ts`); `identity-infra` segue com 90,47% de statements e 83,33% de branches (medição de 2026-11-30). Os testes de integração (`PrismaQuestionBank`, `PrismaExamAttemptRepository`) só rodam no CI (job Integration, com `INTEGRATION_DB=true`), não estão nessa contagem
- CI (GitHub Actions) com o job **Integration (Postgres)**: service container `postgres:16` com credenciais descartáveis, `prisma migrate deploy` e `nx run-many -t test-integration` com `INTEGRATION_DB=true` (a trava `jest.integration-gate.js` pula esses testes sem a variável, para nunca gravarem no banco de desenvolvimento ou demo). O job não é obrigatório no ruleset `proteger-main`. O alvo `test-integration` tem padrões em `targetDefaults` do `nx.json` e hoje existe em `shared-prisma` (fumaça `SELECT 1`), `import-infra` e `quiz-infra` (`PrismaQuestionBank`, só prova no CI)
- lint, test, build funcionando para todos os projetos
- skill `bounded-context-scaffolder` criada (gera novo bounded context com estrutura + proteções)

Não existe ainda:

- Simulado do mentor, upload do banco geral pela tela (Fatia 6), autenticação do aluno (Marco 3.2)
- `libs/course/domain`, `libs/course/application`, `libs/course/infra` (Etapa 3)
- Restante das camadas application e infra do contexto `identity` (ports e adapters de Organization, Membership e Invitation — Etapa 3)
- Prisma models `Organization`, `Membership` e `Invitation` (Etapa 3; o model `User` já existe)
- Endpoints para `identity` (criar organização, criar usuário, gerenciar membership)
- Autenticação/autorização (OAuth, JWT) — identity context isolado, sem login ainda
- Importadores de PDF/DOCX (apenas texto estruturado em POST /api/draft-questions por enquanto)
- Importação por modelo estruturado JSON/Markdown via port QuestionImporter (ver ADR-004), ainda não implementada
- Quiz: criação e publicação pelo mentor (Etapa 3); a execução e o resultado do aluno existem só para o simulado geral (sorteado do banco), com as tentativas persistidas no Prisma
- Banco de dados real no ambiente de desenvolvimento (`DATABASE_URL` vem do ambiente: Codespaces Secrets no Codespace; nunca criar `.env` com o valor nem exportá-lo no terminal). No CI, o PostgreSQL existe só dentro do job Integration (Postgres)

Fotografia de 2026-11-25, `main` no commit `ef5403e`, depois dos PRs #11 a #22. ADR-010 (IA gratuita e opcional na geração de rascunhos) está **aceito e implementado** (adaptadores `mock` e `groq`, SSE e tela do mentor); os achados do fechamento estão nos itens 14 a 18 do ADR (fallback do JSON final quebrado, `--webpack`, `usage` = gerações restantes, teto global provisório, qualidade das perguntas). O `package.json` tem um override de `effect` (`^3.22.1`, PR #17) por vulnerabilidade na dependência transitiva do Prisma; remover quando o Prisma 7.x trouxer o `effect` corrigido.

**Legado até a Fatia 8.** A tela `/rascunhos/novo`, com geração por texto colado e quantidade, é **legado** e **não representa o fluxo oficial do mentor** descrito em `docs/REGRAS_DO_PRODUTO.md`, seção 7.2 (o mentor escolhe a certificação e os domínios, sem colar texto nem escolher quantidade). Ela, o port `QuestionDraftGenerator`, os adaptadores `mock` e `groq`, a tool `validar_questao` e o limitador ficam como estão até a Fatia 8 (IA por domínio); o ADR-010 continua aceito.

## 2. Como este repositório evolui

O desenvolvimento segue três etapas definidas pelo responsável do projeto:

1. **Etapa 1 — Fundação documental**: apenas `README.md`, `CLAUDE.md`, `AGENT.md`.
2. **Etapa 2 — Primeiro artefato**: monorepo Nx + fluxo mínimo (texto estruturado
   → `DraftQuestion` → persistência → consulta), validando a arquitetura de ponta
   a ponta.
3. **Etapa 3 — MVP 1**: importação/extração automatizada, revisão do mentor,
   criação/publicação de quiz, política de feedback, resposta do estudante e
   resultado.

Marcos dentro de uma etapa representam progressos coesos e devem ser commitados
isoladamente.

Um agente não deve pular etapas nem antecipar trabalho de etapas futuras sem
instrução explícita do responsável do projeto.

## 3. Comandos

Não há scripts em `package.json`; todos os comandos passam pelo Nx (`npx nx`).

```bash
# Setup (instalação reprodutível a partir do lockfile)
npm ci

# Checks em todos os projetos
npx nx run-many -t lint test build

# Por projeto (<projeto>: api, web, shared-domain, import-domain)
npx nx lint <projeto>
npx nx test <projeto>
npx nx build <projeto>     # nas libs de domínio, compila com `lib: es2022` e `types: []`, sem tipos de Node/DOM

# Testes de domínio (sem banco)
npx nx test shared-domain
npx nx test import-domain

# Grafo de dependências entre projetos
npx nx graph

# Execução local
PORT=3333 npx nx serve api   # http://localhost:3333/api (sem PORT, usa 3000)
npx nx dev web               # http://localhost:3000

# Simulado (/simulado) de ponta a ponta: API na 3333 e web na 3000, o web repassa /api/exam-attempts para a API.
# A API precisa de DEMO_STUDENT_ID (aluno de demonstração, só no servidor; sem ela as rotas respondem 503).
# Dois terminais:
DEMO_STUDENT_ID=aluno-demo PORT=3333 npx nx serve api   # terminal 1
npx nx dev web                                          # terminal 2 -> http://localhost:3000/simulado
# Um terminal só (a API sobe em segundo plano; não use PORT no web, o dev dele usa a 3000):
(DEMO_STUDENT_ID=aluno-demo PORT=3333 npx nx serve api &) ; npx nx dev web

# Banco geral de questões (Fatia 5): aplicar a migration no banco do DATABASE_URL, validar e carregar questões (dry-run por padrão)
npx prisma migrate deploy
npx nx build api
node dist/apps/api/load-bank.js dados-privados/questoes.json           # dry-run: valida e relata, não grava
node dist/apps/api/load-bank.js dados-privados/questoes.json --apply   # grava (aprovação do admin)
# Exemplo fictício completo (guia FIC-01 + 16 questões): ver docs/exemplos/banco-geral/README.md

# Testes de integração (com banco PostgreSQL real; *.integration.spec.ts ficam fora do `test`)
# TRAVA: eles GRAVAM no banco de DATABASE_URL, então só rodam com INTEGRATION_DB=true (o job Integration do CI a define, contra o
# service container descartável). Sem a variável, são pulados com uma mensagem. NUNCA aponte DATABASE_URL para o banco de desenvolvimento
# ou de demo (Neon) com INTEGRATION_DB=true; use um Postgres descartável.
INTEGRATION_DB=true npx nx run-many -t test-integration      # todos os projetos com o alvo (é o que o CI roda)
INTEGRATION_DB=true npx nx run import-infra:test-integration # um projeto só

# Testes de um bounded context específico
npx nx run identity-domain:test
npx nx run import-application:test
npx nx run quiz-domain:test
npx nx run quiz-application:test
npx nx run quiz-infra:test

# Gerar novo bounded context (via Claude Code)
# Invocar skill: "Using the Bounded Context Scaffolder skill, scaffold a new bounded context called 'quiz'"
# Skill gera 3 libs (domain/application/infra) com proteções (types: [], domainLayer)

# Prisma (não requer banco para validar o schema)
npx prisma validate
```

Os install scripts de dependências nativas (Prisma, SWC, Nx, sharp etc.) estão
aprovados no campo `allowScripts` do `package.json`. Novas dependências com
install scripts precisam ser aprovadas explicitamente
(`npm install-scripts approve <pkg>`).

Este arquivo deve ser atualizado sempre que novos comandos reais existirem — não
inventar comandos hipotéticos.

## 4. Convenções de commit e mudanças

- Cada etapa do roadmap deve corresponder a um conjunto coeso de mudanças,
  revisável isoladamente.
- Mudanças que alterem uma fronteira arquitetural (ver `CLAUDE.md`, seção
  "Regras não negociáveis") devem ser explicadas antes de implementadas, mesmo
  que pequenas.
- Não introduzir dependências novas (bibliotecas, serviços externos, provedores
  de IA) sem que isso esteja explicitamente decidido no `README.md` ou aprovado
  na conversa com o responsável do projeto.
- Logs de red-green-refactor ficam em `docs/logs/` (`LOG-RED-GREEN-REFACTOR-N.md`,
  N = próximo número livre). Novos logs nascem lá, nunca na raiz do repositório.

## 5. Checklist antes de propor código

Um agente que for gerar código neste repositório deve, antes de escrever
qualquer arquivo:

- [ ] Confirmar em qual etapa do roadmap a tarefa se encaixa.
- [ ] Confirmar que a mudança respeita as fronteiras de `libs/*/domain`,
      `libs/*/application`, `libs/*/infra` descritas em `CLAUDE.md`.
- [ ] Confirmar que `scope:quiz` e `scope:import` não estão sendo acoplados
      diretamente.
- [ ] Confirmar que nenhum recurso pertencente a uma organização (`Quiz`,
      `DraftQuestion`, `Attempt`, `Material`, `Course` etc.) está sendo criado sem
      `organizationId` — lembrando que `User` é a exceção (relaciona-se a
      organizações via `Membership`, ver `README.md`, seção 6.1).
- [ ] Confirmar que nenhum fluxo automatizado está publicando conteúdo sem
      revisão do mentor.
- [ ] Confirmar que a mudança respeita as regras de tagging do Nx (`scope:*` e
      `type:*`) e não viola `enforce-module-boundaries` do ESLint.
- [ ] Confirmar que skill `bounded-context-scaffolder` pode ser usada para gerar
      novo bounded context, se aplicável (nunca criar lib manualmente se há skill).

## 6. Referências

- Regras de produto (fonte oficial): `docs/REGRAS_DO_PRODUTO.md`
- Visão de produto, princípios, arquitetura-alvo e roadmap: `README.md`
- Regras de arquitetura e convenções de código: `CLAUDE.md`