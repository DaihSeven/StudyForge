import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { DEMO_STUDENT_ENV_TOKEN, GUIDES_DIR_TOKEN, InMemoryExamAttemptRepository, InMemoryQuestionBank } from '@studyforge/quiz/infra';
import { EXAM_ATTEMPT_REPOSITORY_TOKEN, QUESTION_BANK_TOKEN, type BankQuestion } from '@studyforge/quiz/application';
import { ExamAttemptResultSchema, ExamAttemptViewSchema, DomainShortageSchema } from '@studyforge/shared/contracts';
import { PrismaService } from '@studyforge/shared/prisma';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { CertificationsModule } from '../certifications/certifications.module';
import { ExamAttemptModule } from './exam-attempt.module';

/** Guia FICTÍCIO (FIC-01): tamanhos 5 e 10, domínios D1 60% e D2 40% (cotas 3/2 e 6/4), formatos 4/1 e 5/2. Nenhum dado de prova real. */
const GUIDE = `# Exemplo Certificação Fictícia (FIC-01)

## Perfil da prova

| Campo | Valor | Origem |
| --- | --- | --- |
| Provedor | Exemplo | guia oficial |
| Nome da certificação | Certificação Fictícia | guia oficial |
| Código da prova | FIC-01 | guia oficial |
| Versão do guia | ficticia-1 | guia oficial |
| Total de questões da prova | 10 | guia oficial |
| Tamanhos do simulado geral | 5, 10 | decisão da autora: tamanhos de teste |
| Tempo (minutos) | 20 | guia oficial |
| Nota de corte (%) | 70 | decisão da autora: valor de teste |
| Pontuação oficial de aprovação | 700 de 1.000 | guia oficial |

### Tipos de questão

| Nº de alternativas | Nº de corretas | Origem |
| --- | --- | --- |
| 4 | 1 | guia oficial |
| 5 | 2 | decisão da autora: valor de teste |

### Domínios e pesos

| Código | Nome | Peso (%) | Origem |
| --- | --- | --- | --- |
| D1 | Primeiro | 60 | guia oficial |
| D2 | Segundo | 40 | guia oficial |

## Descrição do conteúdo de cada domínio

### D1: Primeiro

Texto fictício do primeiro domínio.

### D2: Segundo

Texto fictício do segundo domínio.
`;

/** Questões fictícias 4/1 (A correta) do domínio, ids `${domínio}-${n}`. */
const bankOf = (counts: Record<string, number>): BankQuestion[] =>
  Object.entries(counts).flatMap(([domainId, count]) =>
    Array.from({ length: count }, (_, index) => ({
      guideVersion: 'ficticia-1',
      props: {
        id: `${domainId}-${index}`,
        certificationCode: 'FIC-01',
        domainId,
        format: { alternatives: 4, correct: 1 },
        statement: `Enunciado ${domainId}-${index}?`,
        alternatives: ['A', 'B', 'C', 'D'].map((letter) => ({ letter, text: `Texto ${letter}`, isCorrect: letter === 'A' })),
        explanation: `Explicação ${domainId}-${index}.`,
      },
    })),
  );

/** Testes por HTTP de verdade (porta efêmera, guia e banco fictícios, tentativas em memória só nos testes): sem mocks dos use cases. */
/** O JSON das respostas: campos usados nos testes, todos opcionais. */
type Body = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any -- corpo de resposta heterogêneo nos testes

/** Sobe a API de teste sobre uma pasta de guias e um banco em memória (o PrismaService é trocado por um vazio: nenhuma conexão). */
async function startApp(guidesDir: string, questions: BankQuestion[], env: Record<string, string | undefined>) {
  const moduleRef = await Test.createTestingModule({ imports: [ExamAttemptModule, CertificationsModule] })
    .overrideProvider(DEMO_STUDENT_ENV_TOKEN)
    .useValue(env)
    .overrideProvider(GUIDES_DIR_TOKEN)
    .useValue(guidesDir)
    .overrideProvider(PrismaService)
    .useValue({})
    .overrideProvider(QUESTION_BANK_TOKEN)
    .useValue(new InMemoryQuestionBank(questions))
    .overrideProvider(EXAM_ATTEMPT_REPOSITORY_TOKEN)
    .useValue(new InMemoryExamAttemptRepository())
    .compile();
  const app = moduleRef.createNestApplication();
  app.setGlobalPrefix('api');
  await app.listen(0);
  return { app, base: `http://127.0.0.1:${(app.getHttpServer().address() as AddressInfo).port}/api/exam-attempts` };
}

describe('ExamAttemptController (HTTP)', () => {
  let app: INestApplication;
  let base: string;
  let dir: string;
  const env: Record<string, string | undefined> = { DEMO_STUDENT_ID: 'aluno-demo' };

  beforeEach(async () => {
    env['DEMO_STUDENT_ID'] = 'aluno-demo';
    dir = await mkdtemp(join(tmpdir(), 'api-exam-'));
    await writeFile(join(dir, 'exemplo-fic-01.md'), GUIDE);
    ({ app, base } = await startApp(dir, bankOf({ D1: 8, D2: 5 }), env));
  });
  afterEach(async () => {
    await app.close();
    await rm(dir, { recursive: true, force: true });
  });

  const call = async (method: string, path: string, body?: unknown) => {
    const response = await fetch(`${base}${path}`, { method, headers: { 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
    return { status: response.status, body: (await response.json()) as Body };
  };
  const startAttempt = async (mode: 'STUDY' | 'EXAM', size = 5) => (await call('POST', '', { certificationCode: 'FIC-01', size, mode })).body;

  it('POST starts an attempt: 201, a view valid for the contract and an unpredictable UUID', async () => {
    const response = await call('POST', '', { certificationCode: 'FIC-01', size: 10, mode: 'EXAM' });
    expect(response.status).toBe(201);
    expect(ExamAttemptViewSchema.safeParse(response.body).success).toBe(true);
    expect(response.body.attemptId).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(response.body.questions).toHaveLength(10);
    expect(response.body.progress.deadlineAt).not.toBeNull();
  });

  it('NEVER sends isCorrect or an explanation with the questions (start, read and after answering)', async () => {
    const view = await startAttempt('EXAM');
    await call('PUT', `/${view.attemptId}/answers`, { questionId: view.questions[0].id, letter: 'A' });
    const read = await call('GET', `/${view.attemptId}`);
    for (const payload of [view, read.body]) {
      const json = JSON.stringify(payload);
      expect(json).not.toContain('isCorrect');
      expect(json).not.toContain('explanation');
    }
  });

  it('POST with an invalid body answers 400 VALIDATION_ERROR', async () => {
    const response = await call('POST', '', { certificationCode: 'FIC-01', size: 5, mode: 'PRACTICE' });
    expect(response.status).toBe(400);
    expect(response.body.code).toBe('VALIDATION_ERROR');
  });

  it('GET of an unknown attempt answers 404 ATTEMPT_NOT_FOUND', async () => {
    const response = await call('GET', '/00000000-0000-4000-8000-000000000000');
    expect(response.status).toBe(404);
    expect(response.body.code).toBe('ATTEMPT_NOT_FOUND');
  });

  it('answers 404 (the same) when the attempt belongs to another student', async () => {
    const view = await startAttempt('STUDY');
    env['DEMO_STUDENT_ID'] = 'outro-aluno';
    expect((await call('GET', `/${view.attemptId}`)).status).toBe(404);
    expect((await call('PUT', `/${view.attemptId}/answers`, { questionId: view.questions[0].id, letter: 'A' })).status).toBe(404);
    expect((await call('POST', `/${view.attemptId}/finish`)).status).toBe(404);
    expect((await call('GET', `/${view.attemptId}/result`)).status).toBe(404);
  });

  it('answers 503 DEMO_STUDENT_NOT_CONFIGURED when the server variable is missing', async () => {
    env['DEMO_STUDENT_ID'] = undefined;
    const response = await call('POST', '', { certificationCode: 'FIC-01', size: 5, mode: 'STUDY' });
    expect(response.status).toBe(503);
    expect(response.body.code).toBe('DEMO_STUDENT_NOT_CONFIGURED');
  });

  it('PUT validates the body (lowercase letter -> 400) and maps domain errors: unknown letter 400, out of turn in study 409', async () => {
    const view = await startAttempt('STUDY');
    const id = view.attemptId;
    expect((await call('PUT', `/${id}/answers`, { questionId: view.questions[0].id, letter: 'a' })).status).toBe(400);
    const unknownLetter = await call('PUT', `/${id}/answers`, { questionId: view.questions[0].id, letter: 'Z' });
    expect([unknownLetter.status, unknownLetter.body.code]).toEqual([400, 'UNKNOWN_LETTER']);
    const outOfTurn = await call('PUT', `/${id}/answers`, { questionId: view.questions[1].id, letter: 'A' });
    expect([outOfTurn.status, outOfTurn.body.code]).toEqual([409, 'NOT_CURRENT_QUESTION']);
  });

  it('study: marks, confirms and gets the feedback with the explanation only now; confirming without the exact letters is 409', async () => {
    const view = await startAttempt('STUDY');
    const id = view.attemptId;
    const first = view.questions[0];
    const early = await call('POST', `/${id}/confirmations`, { questionId: first.id });
    expect([early.status, early.body.code]).toEqual([409, 'WRONG_ANSWER_COUNT']);
    const progress = await call('PUT', `/${id}/answers`, { questionId: first.id, letter: 'A' });
    expect(progress.status).toBe(200);
    expect(progress.body.answers).toEqual({ [first.id]: ['A'] });
    const confirmed = await call('POST', `/${id}/confirmations`, { questionId: first.id });
    expect(confirmed.status).toBe(200);
    expect(confirmed.body.feedback.explanation.length).toBeGreaterThan(0);
    expect(confirmed.body.progress).toMatchObject({ confirmed: [first.id], currentIndex: 1 });
    const locked = await call('PUT', `/${id}/answers`, { questionId: first.id, letter: 'B' });
    expect([locked.status, locked.body.code]).toEqual([409, 'QUESTION_LOCKED']);
  });

  it('exam: the result is 409 before finishing; finishing gives pass/fail and every explanation; it cannot be finished again', async () => {
    const view = await startAttempt('EXAM');
    const id = view.attemptId;
    const notYet = await call('GET', `/${id}/result`);
    expect([notYet.status, notYet.body.code]).toEqual([409, 'ATTEMPT_NOT_FINISHED']);
    const finished = await call('POST', `/${id}/finish`);
    expect(finished.status).toBe(200);
    expect(ExamAttemptResultSchema.safeParse(finished.body).success).toBe(true);
    expect(finished.body).toMatchObject({ mode: 'EXAM', finishedBy: 'USER', correct: 0, total: 5, passed: false, passingScorePercent: 70, officialPassingScore: '700 de 1.000', certificationProvider: 'Exemplo' });
    expect(finished.body.review).toHaveLength(5);
    expect((await call('GET', `/${id}/result`)).body).toEqual(finished.body);
    const again = await call('POST', `/${id}/finish`);
    expect([again.status, again.body.code]).toEqual([409, 'ATTEMPT_FINISHED']);
    const changed = await call('PUT', `/${id}/answers`, { questionId: view.questions[0].id, letter: 'A' });
    expect([changed.status, changed.body.code]).toEqual([409, 'ATTEMPT_FINISHED']);
  });

  it('study: finishing before answering every question is 409 STUDY_INCOMPLETE', async () => {
    const view = await startAttempt('STUDY');
    const response = await call('POST', `/${view.attemptId}/finish`);
    expect([response.status, response.body.code]).toEqual([409, 'STUDY_INCOMPLETE']);
  });
  describe('simulado geral: certificação, tamanho e sorteio do banco', () => {
    const domains = (view: Body) => view.questions.map((q: Body) => q.domainId).sort().join('');

    it('draws the quota of each domain from the bank (size 5 -> 3 + 2; size 10 -> 6 + 4)', async () => {
      expect(domains(await startAttempt('STUDY', 5))).toBe('D1D1D1D2D2');
      expect(domains(await startAttempt('STUDY', 10))).toBe('D1D1D1D1D1D1D2D2D2D2');
    });

    it('prefers the questions the student has not seen: the second attempt shares no question with the first', async () => {
      const ids = (view: Body) => view.questions.map((q: Body) => q.id);
      const first = ids(await startAttempt('STUDY'));
      const second = ids(await startAttempt('EXAM'));
      expect(first.filter((id: string) => second.includes(id))).toEqual([]);
    });

    it('answers 404 CERTIFICATION_NOT_FOUND for a certification with no guide', async () => {
      const response = await call('POST', '', { certificationCode: 'NAO-EXISTE', size: 5, mode: 'STUDY' });
      expect([response.status, response.body.code]).toEqual([404, 'CERTIFICATION_NOT_FOUND']);
    });

    it('answers 400 SIZE_NOT_OFFERED for a size that the profile does not offer', async () => {
      const response = await call('POST', '', { certificationCode: 'FIC-01', size: 7, mode: 'STUDY' });
      expect([response.status, response.body.code]).toEqual([400, 'SIZE_NOT_OFFERED']);
    });

    it.each([[{ certificationCode: 'FIC-01', mode: 'STUDY' }], [{ size: 5, mode: 'STUDY' }], [{ certificationCode: 'FIC-01', size: '5', mode: 'STUDY' }], [{ mode: 'STUDY' }]])('answers 400 VALIDATION_ERROR for the body %j', async (body) => {
      const response = await call('POST', '', body);
      expect([response.status, response.body.code]).toEqual([400, 'VALIDATION_ERROR']);
    });
  });
});

describe('ExamAttemptController: banco sem questões suficientes', () => {
  let app: INestApplication | undefined;
  let dir: string;
  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'api-exam-'));
    await writeFile(join(dir, 'exemplo-fic-01.md'), GUIDE);
  });
  afterEach(async () => {
    await app?.close();
    app = undefined;
    await rm(dir, { recursive: true, force: true });
  });
  const post = async (base: string, body: unknown) => {
    const response = await fetch(base, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    return { status: response.status, body: (await response.json()) as Body };
  };

  it('answers 409 INSUFFICIENT_DOMAIN_QUESTIONS listing EVERY domain that falls short, each with its own shortage, and keeps no attempt', async () => {
    const started = await startApp(dir, bankOf({ D1: 2, D2: 1 }), { DEMO_STUDENT_ID: 'aluno-demo' });
    app = started.app;
    const response = await post(started.base, { certificationCode: 'FIC-01', size: 5, mode: 'STUDY' });
    expect([response.status, response.body.code]).toEqual([409, 'INSUFFICIENT_DOMAIN_QUESTIONS']);
    expect(response.body.shortages).toEqual([
      { domainId: 'D1', domainName: 'Primeiro', quota: 3, available: 2, missing: 1 },
      { domainId: 'D2', domainName: 'Segundo', quota: 2, available: 1, missing: 1 },
    ]);
    expect(response.body.shortages.every((shortage: unknown) => DomainShortageSchema.safeParse(shortage).success)).toBe(true);
  });

  it('refuses the bigger size but still serves the smaller one when only the big quota is out of reach', async () => {
    const started = await startApp(dir, bankOf({ D1: 3, D2: 2 }), { DEMO_STUDENT_ID: 'aluno-demo' });
    app = started.app;
    expect((await post(started.base, { certificationCode: 'FIC-01', size: 10, mode: 'STUDY' })).status).toBe(409);
    expect((await post(started.base, { certificationCode: 'FIC-01', size: 5, mode: 'STUDY' })).status).toBe(201);
  });

  it('an empty bank refuses every size, naming every domain', async () => {
    const started = await startApp(dir, [], { DEMO_STUDENT_ID: 'aluno-demo' });
    app = started.app;
    const response = await post(started.base, { certificationCode: 'FIC-01', size: 5, mode: 'EXAM' });
    expect(response.status).toBe(409);
    expect(response.body.shortages.map((s: Body) => s.domainId)).toEqual(['D1', 'D2']);
  });

  it('questions of an older guide version are not served', async () => {
    const old = bankOf({ D1: 8, D2: 5 }).map((question) => ({ ...question, guideVersion: 'ficticia-0' }));
    const started = await startApp(dir, old, { DEMO_STUDENT_ID: 'aluno-demo' });
    app = started.app;
    expect((await post(started.base, { certificationCode: 'FIC-01', size: 5, mode: 'STUDY' })).status).toBe(409);
  });
});

/** Os guias REAIS de docs/certificacoes só são usados para conferir que os perfis carregam; nenhuma questão nem valor do guia entra no teste. */
describe('ExamAttemptController: guias reais de docs/certificacoes', () => {
  it('loads the real guides, and with an empty bank every certification is refused for lack of questions (the API still starts)', async () => {
    const realDir = resolve(__dirname, '../../../../../docs/certificacoes');
    const started = await startApp(realDir, [], { DEMO_STUDENT_ID: 'aluno-demo' });
    try {
      const certifications = (await (await fetch(started.base.replace('/exam-attempts', '/certifications'))).json()) as Body[];
      expect(Array.isArray(certifications)).toBe(true);
      for (const { code } of certifications) {
        const profile = (await (await fetch(started.base.replace('/exam-attempts', `/certifications/${code}`))).json()) as Body;
        const response = await fetch(started.base, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ certificationCode: code, size: profile.examSizes[0], mode: 'STUDY' }) });
        expect(response.status).toBe(409);
        expect(((await response.json()) as Body).shortages.length).toBe(profile.domains.length);
      }
    } finally {
      await started.app.close();
    }
  });
});
