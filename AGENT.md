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
(repositório em memória; reiniciar a API perde as tentativas) e o web fala com `/api/exam-attempts` pelo proxy do Next,
validando cada resposta com os contratos de `shared/contracts` (`exam-attempt-api.schema`). **A questão enviada ao
navegador nunca leva `isCorrect` nem explicação antes da hora**: o gabarito só sai no feedback do estudo ou no resultado.
O exame é o FICTÍCIO (certificação, domínios, pesos, tempo e nota de corte inventados), movido para
`libs/quiz/infra/src/lib/exam-source/fictitious-exam.data.ts`, validado pelos contratos e pelo domínio ao carregar
(falha alto se estiver inconsistente). Some quando o banco geral existir (Fatia 4).

**Guias e perfis de prova (Fatia 4, `docs/REGRAS_DO_PRODUTO.md`, seção 5).** Cada prova tem um guia em Markdown em `docs/certificacoes/`, um arquivo por prova
(`<provedor>-<codigo>.md` em minúsculas, ex.: `aws-clf-c02.md`), no formato do `_modelo.md` (tabelas com coluna **Origem** em todas as linhas: `guia oficial` ou
`decisão da autora: <motivo>`). Peças: `parseGuideMarkdown` (`quiz/infra`, função pura, devolve todos os erros com arquivo e linha, sem biblioteca nova),
`FileSystemGuideSource`, `LoadGuidesUseCase` (cada perfil passa por `ExamProfile.create`), `GuideRouter` (`quiz/domain`: um guia por código, código normalizado, nome do
arquivo = provedor + código) e `GET /api/certifications` e `GET /api/certifications/:code` (só leitura). O build copia `docs/certificacoes/*.md` para
`dist/apps/api/guias/` e a API lê de lá na subida (`GUIDES_DIR` troca a pasta); **guia inválido ou pasta ilegível impede a API de subir**, com a lista de problemas.
Pasta sem guia real sobe com aviso. Só a versão atual do guia fica no arquivo. A nota de corte é um percentual (conversão da pontuação oficial: decisão da autora,
registrada na Origem); o campo "Pontuação oficial de aprovação" (texto livre) e o provedor do guia aparecem ao lado dela no resultado da prova (`Nota de corte: 70%
(baseada na pontuação oficial de AWS: 700 de 1.000).`), vindos do servidor. O simulado fictício de `/simulado` AINDA não usa os guias (a fonte dele troca na fatia do banco geral).
Quem consome o perfil fora do quiz (importação, IA por domínio, Fatia 3b) o receberá pelo contrato `ExamProfile`, nunca importando `quiz`. Validar um guia: ver `docs/certificacoes/README.md`.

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
- **Fatia 4 ou 5 — versão do guia na questão:** a questão **não carrega a versão do guia** (`ExamQuestion` só tem
  `certificationCode` e `domainId`). Quando os domínios mudarem entre versões do guia, as questões do banco vão exigir um
  **mapeamento** de domínio por versão. Isso precisa ser decidido antes de o banco geral existir. A tentativa já guarda o
  `guideVersion` do perfil em que foi feita.
- **Persistência das tentativas:** o repositório é em memória. Persistir (Prisma) fica para fatia própria, com o
  snapshot das questões que o agregado já guarda.

`AGENT.md` complementa o `CLAUDE.md`. Em caso de conflito, as decisões
específicas registradas no `CLAUDE.md` e no `README.md` prevalecem.

## 1. Estado atual do repositório

O projeto está na **Etapa 2 — Primeiro artefato**, com os **Marcos 2.1–2.5**
concluídos e o contexto `identity` scaffoldado (domínio completo com 21 testes;
application e infra com o `UserRepository` (`findById`, `findByEmail`, `save`), o `PrismaUserRepository` e o model `User`;
restante de application/infra do `identity` ainda por fazer). Existe hoje:

- monorepo Nx 23 com 14 projetos
- `apps/api` (NestJS 11): ZodValidationPipe, POST /api/draft-questions endpoint com validação Zod, o módulo `exam-attempt` (`/api/exam-attempts`: iniciar, ler, responder, confirmar, finalizar e resultado) e o módulo `certifications` (`/api/certifications`: lista e perfil de cada guia)
- `apps/web` (Next.js 16, App Router, `--webpack`): tela do mentor `/rascunhos/novo` e tela do simulado `/simulado` (a raiz `/` redireciona para `/simulado`), que consome a API `/api/exam-attempts` (exame fictício de 25 questões, modos estudo e prova, sem regra de negócio na tela); só consome `shared/contracts` e fala com a API pelo proxy (`rewrites`) do Next
- **shared (kernel)**:
  - `libs/shared/domain`: EntityId, OrganizationId, Result, DomainError, Alternative, QuestionType, regras por tipo
  - `libs/shared/contracts`: Zod schemas (CreateDraftQuestionCommandSchema; geração por IA; simulado: `ExamProfileSchema`, `ExamQuestionSchema`, `ExamAnswersSchema`, `ExamModeSchema`, `ExamResultSchema` e, na Fatia 3, os contratos HTTP da tentativa em `exam-attempt-api.schema`; só estrutura)
  - `libs/shared/prisma`: PrismaService centralizado (Prisma 7.10 + pg adapter)
- **import context** (Marcos 2.2–2.5):
  - `libs/import/domain`: DraftQuestion, Alternative, regras de validação
  - `libs/import/application`: CreateDraftQuestionUseCase, ports (IdGenerator, DraftQuestionRepository)
  - `libs/import/infra`: CryptoIdGeneratorAdapter, PrismaDraftQuestionRepository, ImportInfraModule
- **quiz context** (Fatia 3):
  - `libs/quiz/domain`: `ExamProfile`, `QuestionFormat`, `ExamQuestion`, cotas, escala do tempo, pontuação e `ExamAttempt` (140 testes, sem `QuestionType`)
  - `libs/quiz/application`: use cases `StartExamAttempt`, `GetExamAttempt`, `SelectAnswer`, `ConfirmAnswer`, `FinishExamAttempt`, `GetExamAttemptResult` e ports (repositório, fonte do exame, relógio, gerador de id, aluno da requisição)
  - `libs/quiz/infra`: repositório em memória, exame fictício, UUID, relógio do sistema, aluno de demonstração (`DEMO_STUDENT_ID`) e `QuizInfraModule`
- **identity context** (Marco 2.6, novo):
  - `libs/identity/domain`: User, Organization, Membership, MembershipRole (23 testes, sem organizationId em User)
  - `libs/identity/application`: port `UserRepository` e `DuplicateEmailError` (use-cases/ ainda vazio)
  - `libs/identity/infra`: `PrismaUserRepository` (ainda não registrado no `IdentityInfraModule`, que segue vazio)
- Prisma 7.10 com schema: models User, DraftQuestion (com alternativas compostas) e Alternative
- Migrações criadas: 20261001231755_init, 20261109190000_create_users
- ESLint: regras scope (shared, import, identity, api, web) e type (domain, application, infra, contracts)
- 905 testes unitários, todos sem banco (shared-domain 26, shared-contracts 195, shared-prisma 5, import-domain 44, identity-domain 23, import-application 34, identity-infra 6, import-infra 112, quiz-domain 168, quiz-application 39, quiz-infra 92, api 50, web 111), medidos em 2026-12-01 na branch da Fatia 4; cobertura da Fatia 3 (medida em 2026-11-30) (statements/branches) de `quiz-domain` 98,1%/95,56%, `quiz-application` 98,78%/91,17%, `quiz-infra` 100%/93,75%, `shared-contracts` 100%/92,3%, `api` 100%/95,83% e `web` 96,09%/92,36%; `identity-infra` segue com 90,47% de statements e 83,33% de branches (medição de 2026-11-30)
- CI (GitHub Actions) com o job **Integration (Postgres)**: service container `postgres:16` com credenciais descartáveis, `prisma migrate deploy` e `nx run-many -t test-integration`. O job não é obrigatório no ruleset `proteger-main`. O alvo `test-integration` tem padrões em `targetDefaults` do `nx.json` e hoje existe em `shared-prisma` (fumaça `SELECT 1`) e `import-infra`
- lint, test, build funcionando para todos os projetos
- skill `bounded-context-scaffolder` criada (gera novo bounded context com estrutura + proteções)

Não existe ainda:

- Persistência das tentativas do quiz (Prisma), simulado do mentor, banco geral e sorteio (Fatia 4), autenticação do aluno (Marco 3.2)
- `libs/course/domain`, `libs/course/application`, `libs/course/infra` (Etapa 3)
- Restante das camadas application e infra do contexto `identity` (ports e adapters de Organization, Membership e Invitation — Etapa 3)
- Prisma models `Organization`, `Membership` e `Invitation` (Etapa 3; o model `User` já existe)
- Endpoints para `identity` (criar organização, criar usuário, gerenciar membership)
- Autenticação/autorização (OAuth, JWT) — identity context isolado, sem login ainda
- Importadores de PDF/DOCX (apenas texto estruturado em POST /api/draft-questions por enquanto)
- Importação por modelo estruturado JSON/Markdown via port QuestionImporter (ver ADR-004), ainda não implementada
- Quiz: criação e publicação pelo mentor (Etapa 3); a execução e o resultado do aluno existem só para o simulado geral fictício, em memória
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

# Testes de integração (com banco PostgreSQL real; *.integration.spec.ts ficam fora do `test`)
npx nx run-many -t test-integration      # todos os projetos com o alvo (é o que o CI roda)
npx nx run import-infra:test-integration # um projeto só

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