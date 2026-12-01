# StudyForge

> Plataforma de estudos para criação, edição, publicação e execução de simulados,
> construída a partir de material fornecido pelo mentor em formatos variados.

> **Regras de produto:** a fonte oficial é [`docs/REGRAS_DO_PRODUTO.md`](docs/REGRAS_DO_PRODUTO.md), que tem precedência sobre este README em qualquer conflito de produto. Este arquivo não repete essas regras.

Status: **Etapa 2 concluída** (Marcos 2.1–2.6: fluxo `DraftQuestion` ponta a ponta e contexto `identity` scaffoldado). **Etapa 3 (MVP 1) é a próxima**; o Marco 3.1 está parcial (`UserRepository` com `findByEmail` e `save`).

---

## 1. Contexto e problema

O projeto nasce da experiência real de mentoria voluntária em uma escola de formação
para certificações AWS. A criação de simulados hoje é manual e não existe uma
plataforma que permita transformar material de estudo — em diferentes formatos —
em simulados interativos sem forçar o conteúdo a um formato rígido de entrada.

## 2. Visão do produto

Uma plataforma onde o mentor fornece conteúdo em formatos variados (inicialmente
por modelo estruturado (JSON e Markdown), com um modelo para baixar e preencher;
futuramente PDF e DOCX que sigam esse modelo), e o sistema transforma esse
material em uma estrutura de questões editável — sempre revisável pelo mentor antes
de qualquer publicação.

O estudante responde aos simulados publicados e acompanha seus resultados. O mentor
cria, revisa, configura e publica simulados dentro de uma organização.

No médio/longo prazo, a mesma base evolui para cursos, trilhas de estudo,
certificados e acompanhamento de progresso.

## 3. Princípios

- **AWS é o primeiro contexto de uso, não o domínio estrutural do sistema.** O núcleo
  de domínio (quiz, questão, tentativa) é genérico e não conhece "certificação AWS"
  como conceito de primeira classe.
- **Novos formatos de entrada não devem exigir reescrever o núcleo de quizzes.**
  Importação de material é um módulo plugável, separado do domínio de quiz.
- **Nada de complexidade prematura.** O backend começa como uma aplicação modular,
  organizada dentro de um monorepo Nx, sem microserviços, filas ou múltiplos bancos
  nesta fase.
- **Revisão humana é obrigatória.** Nenhum conteúdo gerado automaticamente (heurística
  ou IA) é publicado sem passar pela revisão explícita do mentor.
- **Multi-tenancy desde o início.** Todo recurso pertencente a uma organização
  (material, quiz, tentativa, curso etc.) pertence a uma organização desde o modelo
  inicial. `User` representa a identidade global e se relaciona às organizações por
  `Membership`.

## 4. Arquitetura-alvo (aprovada)

Camadas conceituais, independentemente de app/lib física:

```
                    ┌───────────────┐
                    │   Interface   │
                    │  Web / API    │
                    └───────┬───────┘
                            ↓
                    ┌───────────────┐
                    │  Application  │
                    │   Use Cases   │
                    └───────┬───────┘
                            ↓
                    ┌───────────────┐
                    │     Domain    │
                    │  Quiz / User  │
                    └───────┬───────┘
                            ↑
              ┌─────────────┴─────────────┐
              │                           │
        Import / Infra              Database / Auth
```

Importadores, banco, autenticação e outros serviços externos implementam portas
usadas pela camada de aplicação; o domínio permanece independente dessas
tecnologias.

- O núcleo de domínio de quiz **não conhece** a origem do conteúdo (PDF, texto
  colado, IA etc.) nem detalhes de persistência ou autenticação — essas
  dependências são invertidas via portas declaradas em `application`.
- A ingestão produz um formato intermediário (`DraftQuestion`) que passa por revisão
  antes de virar uma `Question` oficial do domínio de quiz.
- `quiz` e `import` nunca dependem um do outro diretamente — comunicam-se apenas via
  contratos compartilhados (DTOs).

### 4.1 Monorepo (Nx) — Estado Atual

```
studyforge/
├── apps/
│   ├── api/            # NestJS (com ZodValidationPipe, POST /api/draft-questions)
│   ├── api-e2e/
│   ├── web/            # Next.js (App Router, sem acesso a libs de domínio)
│   └── web-e2e/
├── libs/
│   ├── shared/
│   │   ├── domain/      # kernel comum (EntityId, OrganizationId, Result, DomainError, Alternative, QuestionType)
│   │   ├── contracts/   # DTOs/Zod schemas (CreateDraftQuestionCommandSchema)
│   │   └── prisma/      # PrismaService centralizado
│   ├── identity/        # ✅ NOVO (Etapa 2, Marco 2.6)
│   │   ├── domain/      # User (com createdAt), Organization, Membership, MembershipRole
│   │   ├── application/ # port UserRepository, DuplicateEmailError (use cases na Etapa 3)
│   │   └── infra/       # PrismaUserRepository (ainda não registrado no IdentityInfraModule)
│   ├── quiz/            # ⏳ TODO (Etapa 3)
│   │   ├── domain/
│   │   ├── application/
│   │   └── infra/
│   └── import/          # ✅ Marcos 2.2–2.5
│       ├── domain/      # DraftQuestion, Alternative, QuestionType
│       ├── application/ # CreateDraftQuestionUseCase, ports (IdGenerator, DraftQuestionRepository)
│       └── infra/       # CryptoIdGeneratorAdapter, PrismaDraftQuestionRepository, ImportInfraModule
├── prisma/
│   ├── schema.prisma    # models: User, DraftQuestion, Alternative; Prisma 7.10 + pg adapter
│   └── migrations/      # 20261001231755_init, 20261109190000_create_users
├── prisma.config.ts     # DATABASE_URL via env (na raiz do repositório)
└── nx.json
```

**Estrutura-alvo:** adicionar `quiz` (domain + application + infra) na Etapa 3 e `course` na Etapa 4.

### 4.2 Fronteiras protegidas

1. `web` só depende de `shared/contracts` — nunca de domínio/aplicação/infra do backend.
2. `domain` não depende de nada (sem framework, sem Nest, sem Prisma).
3. `application` depende do `domain` do próprio contexto e pode depender de
   `shared/domain`/`shared/contracts` para atravessar fronteiras; declara *ports*
   e nunca importa implementações concretas de `infra`. Inversão de dependência:
   `infra → application`.
4. `quiz` e `import` nunca dependem um do outro — só via `shared/contracts`.
5. `shared/contracts` não contém lógica de negócio, apenas tipos/DTOs/validação.
6. Todo recurso pertencente a uma organização (`Quiz`, `DraftQuestion`, `Attempt`,
   `Material`, `Course` etc.) carrega `organizationId` como invariante de domínio,
   não como filtro opcional de query. `User` é a exceção: é a identidade global do
   usuário e se relaciona a organizações via `Membership` (ver seção 6.1).
7. Nenhum fluxo automatizado (IA, importer) publica conteúdo diretamente — publicação
   é uma ação explícita do mentor, modelada como use case próprio.
8. Controllers são "burros": recebem DTO validado, chamam use case, mapeiam saída.
   Nenhuma regra de negócio vive em controller.

Essas fronteiras são reforçadas via tags do Nx (`type:*`, `scope:*`) e
`enforce-module-boundaries` no ESLint.

## 5. Domínio: tipos de questão (MVP)

> Os números abaixo descrevem o estado atual do código. Em `docs/REGRAS_DO_PRODUTO.md` (seções 5 e 6), o formato da questão é configuração do perfil da prova, e 4/1 e 5/2 são apenas valores possíveis de perfil.

- `SINGLE_CHOICE`: 4 alternativas (A–D), exatamente 1 correta e 3 incorretas.
- `MULTIPLE_CHOICE`: 5 alternativas (A–E), exatamente 2 corretas e 3 incorretas.

Não implementados neste momento: dissertativa, verdadeiro/falso.

## 6. Multi-tenancy

- Mentor cria uma organização.
- Todo acesso a dados respeita o vínculo do usuário com a organização.
- Entrada em uma organização é por convite com link (ver [ADR-005](docs/adrs/adr-005-convite-por-link-com-token.md)): o professor gera o convite e o aluno aceita após autenticar com Google OAuth, o que cria a `Membership`.

### 6.1 Modelo conceitual

`User` representa a identidade global do usuário e **não carrega `organizationId`
diretamente**. O vínculo com uma ou mais organizações é modelado por `Membership`:

```
User
  │
  └── Membership ──▶ Organization
```

Recursos que pertencem a uma organização (`Quiz`, `DraftQuestion`, `Attempt`,
`Material`, `Course`, entre outros) carregam `organizationId` como invariante do
próprio recurso — não como um atributo herdado do usuário. Isso permite que um
mesmo `User` participe de múltiplas organizações (ex.: mentor em uma escola e
estudante em outra) sem ambiguidade no modelo de dados.

## 7. Stack

| Camada | Escolha |
|---|---|
| Monorepo | Nx |
| Backend | NestJS (use cases como *interactors*, ports como interfaces) |
| Frontend | Next.js (App Router) |
| Banco | PostgreSQL |
| ORM | Prisma |
| Contratos/validação | Zod (`shared/contracts`) |
| Autenticação | Google OAuth |
| Importação de conteúdo | Modelo estruturado (JSON e Markdown) validado com Zod, IA gratuita e opcional (ADR-010), via port `QuestionImporter`. A porta pode ganhar adaptadores de PDF/DOCX depois do MVP 1 (ver [ADR-004](docs/adrs/adr-004-importacao-por-modelo-estruturado.md)) |
| Testes | Jest |

## 8. Roadmap por etapas

**Etapa 1 — Fundação documental** *(concluída)*
`README.md`, `CLAUDE.md`, `AGENT.md` revisados antes de qualquer código.

**Etapa 2 — Primeiro artefato** *(concluída)*
Criação do monorepo Nx e implementação do menor fluxo que valida a arquitetura de
ponta a ponta: texto estruturado → `DraftQuestion` → persistência → consulta.

- Marco 2.1 — infraestrutura do monorepo (Nx, `api`, `web`, Prisma) *(concluído)*
- Marco 2.2 — domínio mínimo (`shared/domain` e `import/domain`) *(concluído)*
- Marco 2.3 — application layer: ports, use cases, contratos Zod *(concluído)*
- Marco 2.4 — infra: PrismaDraftQuestionRepository, CryptoIdGeneratorAdapter, módulos NestJS *(concluído)*
- Marco 2.5 — API REST: ZodValidationPipe, POST /api/draft-questions, testes e2e *(concluído)*
- Marco 2.6 — contexto `identity`: User, Organization, Membership, MembershipRole (domínio scaffoldado) *(concluído)*

**Etapa 3 — MVP 1** *(próxima)*
Implementação das camadas application e infra dos contextos, importação por modelo
estruturado, publicação e execução de quiz.

- Marco 3.1: fechar `identity` (`findById`, `OrganizationRepository`, `MembershipRepository`, entidade `Invitation`, migrations) e registrar os repositórios no `IdentityInfraModule` *(parcial: `UserRepository` com `findByEmail` e `save`)*
- Marco 3.2: autenticação (Google OAuth) e fluxo de convite por link
- Marco 3.3: importação por modelo estruturado (`JsonImporter` e `MarkdownImporter`, modelo para download, erros de validação por questão)
- Marco 3.4: contexto `quiz` (scaffold + domain: Quiz, Question, Attempt, Answer)
- Marco 3.5: publicação (`DraftQuestion` aprovado vira `Question`, ação explícita do mentor)
- Marco 3.6: execução pelo aluno (responder e calcular resultado)

**Etapa 4 — Cursos e novos formatos** *(planejada)*
- Banco de questões e simulados por certificação ([ADR-008](docs/adrs/adr-008-banco-de-questoes-por-certificacao.md)), primeiro item da etapa, depois de quiz, publicação e execução.
- Contexto `course` (scaffold + domain models), fora do MVP 1 porque nenhum fluxo do MVP depende dele (ver [ADR-006](docs/adrs/adr-006-course-fora-do-mvp1.md)).
- Importers de PDF e DOCX (candidatas gratuitas: `pdfjs-dist` ou `pdf-parse`, e `mammoth`), só para materiais que sigam o modelo estruturado.
- Organização pessoal, visibilidade e moderação ([ADR-007](docs/adrs/adr-007-organizacao-pessoal-visibilidade-e-moderacao.md)), a implementar depois do Marco 3.5.

## 9. Decisões

### Decisões fechadas

- **IA gratuita e opcional (ADR-010):** a importação usa modelo estruturado (JSON/Markdown) validado com Zod; quem quiser pode pedir a uma IA externa que preencha o modelo. [ADR-004](docs/adrs/adr-004-importacao-por-modelo-estruturado.md)
- **Importers de PDF e DOCX:** ficam para depois do MVP 1 (Etapa 4), só para materiais que sigam o modelo. [ADR-004](docs/adrs/adr-004-importacao-por-modelo-estruturado.md)
- **Entrada em organização:** convite por link com token e `Invitation`; no MVP o professor copia e envia o link, e o envio automático de email fica para depois. [ADR-005](docs/adrs/adr-005-convite-por-link-com-token.md)
- **Contexto `course`:** sai do MVP 1 e vai para a Etapa 4. [ADR-006](docs/adrs/adr-006-course-fora-do-mvp1.md)
- **Organização pessoal, visibilidade e moderação:** todo usuário tem organização pessoal automática; simulados são `PRIVATE`, `UNLISTED` ou `PUBLIC`; o admin da plataforma (`platformRole` no `User`) modera. Depois do Marco 3.5. [ADR-007](docs/adrs/adr-007-organizacao-pessoal-visibilidade-e-moderacao.md)
- **Banco de questões e simulados por certificação:** banco mantido só pelo admin da plataforma, numa organização da plataforma; simulados de 25 ou 65 questões por sorteio estratificado por domínio, com cotas pelo método do maior resto. Primeiro item da Etapa 4. [ADR-008](docs/adrs/adr-008-banco-de-questoes-por-certificacao.md)

### Decisões em aberto

Nenhuma no momento.

## Como ver a tela do mentor

Tela `/rascunhos/novo` (**legado até a Fatia 8**, não é o fluxo oficial do mentor de `docs/REGRAS_DO_PRODUTO.md`, seção 7.2): o mentor cola o texto, a API gera rascunhos e eles chegam um a um por SSE. A raiz `/` agora redireciona para `/simulado` (Fatia 1); esta tela continua em `/rascunhos/novo`. A API grava cada `DraftQuestion` no PostgreSQL (repositório Prisma), então ela **precisa de um `DATABASE_URL` com as migrations aplicadas**, mesmo com `AI_PROVIDER=mock` (sem rede nem chave). Os ids abaixo são de teste e **temporários até o Marco 3.2** (autenticação).

**De onde vêm as variáveis.** No Codespace, `DATABASE_URL` e `GROQ_API_KEY` vêm dos **Codespaces Secrets**: o ambiente do terminal já as herda, e os processos filhos também. **Não crie `.env`, não copie o valor para arquivos e não exporte a string no terminal.** Fora do Codespace, use o mecanismo de segredos do seu ambiente (ver `.env.example`, sem valores reais). O web nunca recebe chave: só a API a lê.

Terminal 1, API na porta 3333. `AI_PROVIDER` é `mock` (padrão, sem rede) ou `groq` (chamada real, gasta cota gratuita):

```bash
npm ci
npx prisma migrate deploy
AI_PROVIDER=mock PORT=3333 npx nx serve api   # ou AI_PROVIDER=groq
```

Terminal 2, web na porta 3000 (o Next repassa `/api/draft-questions/*` para a API em `http://localhost:3333`, sem CORS; mude com `API_PROXY_TARGET`). O `dev` do web roda com `--webpack`, ver [ADR-010](docs/adrs/adr-010-ia-opcional-na-geracao-de-rascunhos.md), item 14:

```bash
NEXT_PUBLIC_DEMO_ORGANIZATION_ID=org-demo NEXT_PUBLIC_DEMO_MENTOR_ID=mentor-demo npx nx dev web
```

O `/simulado` sorteia as questões do **banco geral** (PostgreSQL): a API precisa do `DATABASE_URL` com a migration `create_question_bank` aplicada e de pelo menos uma certificação com guia e questões carregadas. Para experimentar sem dado real, siga o passo a passo de [`docs/exemplos/banco-geral/README.md`](docs/exemplos/banco-geral/README.md); a carga de questões reais está em [`docs/certificacoes/README.md`](docs/certificacoes/README.md).

No Codespace, abra a aba **Ports** (Portas), localize a **3000** ("Next.js (web)", já encaminhada pelo `devcontainer.json`) e abra o endereço dela no navegador (a raiz redireciona para `/simulado`; a tela do mentor está em `/rascunhos/novo`). Só a 3000 precisa ser aberta: o navegador conversa apenas com o web, e o web fala com a API por dentro do Codespace. **Mantenha as portas privadas.** As variáveis `NEXT_PUBLIC_*` são lidas quando o Next sobe: se mudar, reinicie o `nx dev web`. Se a tela mostrar "API indisponível", a API não está de pé na 3333. Não exponha a API com provedor real publicamente antes do Marco 3.2 ([ADR-010](docs/adrs/adr-010-ia-opcional-na-geracao-de-rascunhos.md), risco aceito).

**Dica ao mentor:** cole **texto de estudo explicativo, não uma lista de tópicos**. Com lista de tópicos, o modelo tende a perguntar o que o texto "menciona"; com texto explicativo, gera perguntas conceituais (achado registrado no ADR-010, item 18).

## IA na geração de rascunhos: onde está cada parte

| Parte | Onde está | Como funciona |
|---|---|---|
| **System prompt** | `libs/import/infra/src/lib/groq/system-prompt.ts` (`buildSystemPrompt`, `buildUserMessage`) | Prompt de sistema montado para a quantidade e o tipo pedidos; o texto do mentor entra só como dado delimitado na mensagem do usuário, nunca no prompt de sistema. |
| **Structured output (Zod)** | Schema: `libs/shared/contracts/src/lib/generated-draft-question.schema.ts`. Validação: `libs/import/application/src/lib/use-cases/generate-draft-questions.use-case.ts` | A Groq **não aceita `response_format` junto com `tools`**, então a requisição não envia `response_format` (`libs/import/infra/src/lib/groq/groq-question-draft-generator.adapter.ts`) e cada item da resposta é validado com Zod depois; itens inválidos vão para `rejected`. |
| **Tool calling** | `libs/import/infra/src/lib/groq/validar-questao.tool.ts` e o laço em `groq-question-draft-generator.adapter.ts` | A tool `validar_questao` roda localmente (schema + regras do domínio) e devolve o erro ao modelo; **no máximo 2 rodadas de correção por questão** (`MAX_CORRECTION_ROUNDS`). Se o JSON final do modelo vier quebrado, o adaptador usa as questões já validadas pela tool (ADR-010, item 15). |
| **Streaming** | API: `apps/api/src/modules/draft-question/generate-draft-questions.controller.ts`. Contrato dos eventos: `libs/shared/contracts/src/lib/generation-events.ts`. Cliente: `apps/web/src/lib/generate-drafts-client.ts` e `sse-parser.ts` | **SSE entre a API e o mentor, um evento por rascunho** (`draft`, `rejected`, `done`, `error`). O provedor é chamado **sem `stream`** (`stream: false`): o streaming do provedor está **adiado** e documentado no [ADR-010](docs/adrs/adr-010-ia-opcional-na-geracao-de-rascunhos.md), item 13. |
