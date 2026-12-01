import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { DEMO_STUDENT_ENV_TOKEN } from '@studyforge/quiz/infra';
import { ExamAttemptResultSchema, ExamAttemptViewSchema } from '@studyforge/shared/contracts';
import type { AddressInfo } from 'node:net';
import { ExamAttemptModule } from './exam-attempt.module';

/** Testes por HTTP de verdade (porta efêmera, exame fictício, tentativas em memória): sem mocks dos use cases. */
/** O JSON das respostas: campos usados nos testes, todos opcionais. */
type Body = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any -- corpo de resposta heterogêneo nos testes

describe('ExamAttemptController (HTTP)', () => {
  let app: INestApplication;
  let base: string;
  const env: Record<string, string | undefined> = { DEMO_STUDENT_ID: 'aluno-demo' };

  beforeEach(async () => {
    env['DEMO_STUDENT_ID'] = 'aluno-demo';
    const moduleRef = await Test.createTestingModule({ imports: [ExamAttemptModule] })
      .overrideProvider(DEMO_STUDENT_ENV_TOKEN)
      .useValue(env)
      .compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    await app.listen(0);
    base = `http://127.0.0.1:${(app.getHttpServer().address() as AddressInfo).port}/api/exam-attempts`;
  });
  afterEach(async () => {
    await app.close();
  });

  const call = async (method: string, path: string, body?: unknown) => {
    const response = await fetch(`${base}${path}`, { method, headers: { 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
    return { status: response.status, body: (await response.json()) as Body };
  };
  const startAttempt = async (mode: 'STUDY' | 'EXAM') => (await call('POST', '', { mode })).body;

  it('POST starts an attempt: 201, a view valid for the contract and an unpredictable UUID', async () => {
    const response = await call('POST', '', { mode: 'EXAM' });
    expect(response.status).toBe(201);
    expect(ExamAttemptViewSchema.safeParse(response.body).success).toBe(true);
    expect(response.body.attemptId).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(response.body.questions).toHaveLength(25);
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
    const response = await call('POST', '', { mode: 'PRACTICE' });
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
    const response = await call('POST', '', { mode: 'STUDY' });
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
    expect(finished.body).toMatchObject({ mode: 'EXAM', finishedBy: 'USER', correct: 0, total: 25, passed: false, passingScorePercent: 70, officialPassingScore: null, certificationProvider: 'Exemplo' });
    expect(finished.body.review).toHaveLength(25);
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
});
