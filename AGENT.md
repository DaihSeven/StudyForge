# AGENT.md

Instruções operacionais para qualquer agente de codificação (Claude Code, ou
outro) que trabalhe neste repositório. Este arquivo foca em *como executar
tarefas* no repositório; para regras de arquitetura e domínio, ver `CLAUDE.md`
e `README.md`.

As regras de produto estão em `docs/REGRAS_DO_PRODUTO.md`, que tem precedência
em conflitos de produto e **não pode ser alterado por nenhuma sessão sem
aprovação explícita da autora**. Este arquivo não repete essas regras.

**Lógica de simulado temporária (Fatias 1 e 2).** Em `apps/web/src/lib` existem dois
arquivos de regra de negócio marcados como `TEMPORÁRIO`, com testes, como exceção
autorizada à regra 1 do `CLAUDE.md`: `simulado-scoring.ts` (pontuação tudo ou nada,
resultado por domínio e aprovação com inteiros) e `simulado-session.ts` (regras dos
modos estudo e prova, como reducer puro). São funções puras, **sem React**, para serem
movidas como estão para `quiz/domain`. Os dois **saem na Fatia 3**. Os tipos locais
(`simulado-types.ts`) foram **removidos na Fatia 2**: o web usa os tipos inferidos dos
contratos Zod de `shared/contracts` (`ExamProfile`, `ExamQuestion`, `ExamAnswers`,
`ExamMode`, `ExamResult`), que validam só estrutura. O fixture
`src/lib/fixtures/simulado-ficticio.json` é **FICTÍCIO** (certificação, domínios, pesos,
tempo e nota de corte inventados), é validado por esses contratos ao carregar e some
quando houver o banco real. As regras de domínio sobre o fixture (pesos somam 100,
cotas, tipo da questão no perfil, nº de corretas igual ao do tipo, letras em ordem,
tamanho em `examSizes`) continuam como **testes** em `apps/web/specs/simulado-ficticio.spec.ts`
e vão para `quiz/domain` na Fatia 3.

**Pendências do simulado (decisões da autora, não implementadas).**
- **Fatia 3 — escala do tempo da prova:** o tempo do modo prova é proporcional ao tamanho
  do simulado, arredondado para cima: `ceil(tempo do perfil × tamanho do simulado ÷ total
  de questões da prova real)`. Hoje o fixture tem total 25 e tamanho 25, então o tempo é o
  do perfil (30 min) sem escala; a fórmula não existe no código.
- **Fatia 4 ou 5 — versão do guia na questão:** a questão **não carrega a versão do guia**
  (`ExamQuestion` só tem `certificationCode` e `domainId`). Quando os domínios mudarem
  entre versões do guia, as questões do banco vão exigir um **mapeamento** de domínio por
  versão. Isso precisa ser decidido antes de o banco geral existir.

`AGENT.md` complementa o `CLAUDE.md`. Em caso de conflito, as decisões
específicas registradas no `CLAUDE.md` e no `README.md` prevalecem.

## 1. Estado atual do repositório

O projeto está na **Etapa 2 — Primeiro artefato**, com os **Marcos 2.1–2.5**
concluídos e o contexto `identity` scaffoldado (domínio completo com 21 testes;
application e infra com o `UserRepository` (`findById`, `findByEmail`, `save`), o `PrismaUserRepository` e o model `User`;
restante de application/infra do `identity` ainda por fazer). Existe hoje:

- monorepo Nx 23 com 11 projetos
- `apps/api` (NestJS 11): ZodValidationPipe, POST /api/draft-questions endpoint com validação Zod
- `apps/web` (Next.js 16, App Router, `--webpack`): tela do mentor `/rascunhos/novo` e tela do simulado `/simulado` (a raiz `/` redireciona para `/simulado`) (Fatia 1: fixture fictício de 25 questões, modos estudo e prova, sem API nem persistência); só consome `shared/contracts` e fala com a API pelo proxy (`rewrites`) do Next
- **shared (kernel)**:
  - `libs/shared/domain`: EntityId, OrganizationId, Result, DomainError, Alternative, QuestionType, regras por tipo
  - `libs/shared/contracts`: Zod schemas (CreateDraftQuestionCommandSchema; geração por IA; simulado: `ExamProfileSchema`, `ExamQuestionSchema`, `ExamAnswersSchema`, `ExamModeSchema`, `ExamResultSchema`, só estrutura)
  - `libs/shared/prisma`: PrismaService centralizado (Prisma 7.10 + pg adapter)
- **import context** (Marcos 2.2–2.5):
  - `libs/import/domain`: DraftQuestion, Alternative, regras de validação
  - `libs/import/application`: CreateDraftQuestionUseCase, ports (IdGenerator, DraftQuestionRepository)
  - `libs/import/infra`: CryptoIdGeneratorAdapter, PrismaDraftQuestionRepository, ImportInfraModule
- **identity context** (Marco 2.6, novo):
  - `libs/identity/domain`: User, Organization, Membership, MembershipRole (23 testes, sem organizationId em User)
  - `libs/identity/application`: port `UserRepository` e `DuplicateEmailError` (use-cases/ ainda vazio)
  - `libs/identity/infra`: `PrismaUserRepository` (ainda não registrado no `IdentityInfraModule`, que segue vazio)
- Prisma 7.10 com schema: models User, DraftQuestion (com alternativas compostas) e Alternative
- Migrações criadas: 20261001231755_init, 20261109190000_create_users
- ESLint: regras scope (shared, import, identity, api, web) e type (domain, application, infra, contracts)
- 609 testes unitários, todos sem banco (shared-domain 26, shared-contracts 165, shared-prisma 5, import-domain 44, identity-domain 23, import-application 34, identity-infra 6, import-infra 112, api 26, web 168), medidos em 2026-11-25, exceto `shared-contracts` e `web`, medidos em 2026-11-30 na branch da Fatia 2; `identity-infra` com 90,47% de statements e 83,33% de branches, `web` com 98,5% e 96,04% e `shared-contracts` com 100% e 92,3% (medições de 2026-11-30)
- CI (GitHub Actions) com o job **Integration (Postgres)**: service container `postgres:16` com credenciais descartáveis, `prisma migrate deploy` e `nx run-many -t test-integration`. O job não é obrigatório no ruleset `proteger-main`. O alvo `test-integration` tem padrões em `targetDefaults` do `nx.json` e hoje existe em `shared-prisma` (fumaça `SELECT 1`) e `import-infra`
- lint, test, build funcionando para todos os projetos
- skill `bounded-context-scaffolder` criada (gera novo bounded context com estrutura + proteções)

Não existe ainda:

- `libs/quiz/domain`, `libs/quiz/application`, `libs/quiz/infra` (Etapa 3)
- `libs/course/domain`, `libs/course/application`, `libs/course/infra` (Etapa 3)
- Restante das camadas application e infra do contexto `identity` (ports e adapters de Organization, Membership e Invitation — Etapa 3)
- Prisma models `Organization`, `Membership` e `Invitation` (Etapa 3; o model `User` já existe)
- Endpoints para `identity` (criar organização, criar usuário, gerenciar membership)
- Autenticação/autorização (OAuth, JWT) — identity context isolado, sem login ainda
- Importadores de PDF/DOCX (apenas texto estruturado em POST /api/draft-questions por enquanto)
- Importação por modelo estruturado JSON/Markdown via port QuestionImporter (ver ADR-004), ainda não implementada
- Quiz: criação, publicação, execução, resultado do estudante (Etapa 3)
- Banco de dados real no ambiente de desenvolvimento (`DATABASE_URL` vem do ambiente: Codespaces Secrets no Codespace; nunca criar `.env` com o valor nem exportá-lo no terminal). No CI, o PostgreSQL existe só dentro do job Integration (Postgres)

Fotografia de 2026-11-25, `main` no commit `ef5403e`, depois dos PRs #11 a #22. ADR-010 (IA gratuita e opcional na geração de rascunhos) está **aceito e implementado** (Semana 11: adaptadores `mock` e `groq`, SSE e tela do mentor); os achados do fechamento estão nos itens 14 a 18 do ADR (fallback do JSON final quebrado, `--webpack`, `usage` = gerações restantes, teto global provisório, qualidade das perguntas). O `package.json` tem um override de `effect` (`^3.22.1`, PR #17) por vulnerabilidade na dependência transitiva do Prisma; remover quando o Prisma 7.x trouxer o `effect` corrigido. Plano do curso e escopo do projeto final: `docs/escopo-projeto-final.md`.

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

# Testes de integração (com banco PostgreSQL real; *.integration.spec.ts ficam fora do `test`)
npx nx run-many -t test-integration      # todos os projetos com o alvo (é o que o CI roda)
npx nx run import-infra:test-integration # um projeto só

# Testes de um bounded context específico
npx nx run identity-domain:test
npx nx run import-application:test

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