import { ExamAttemptResultSchema, ExamAttemptViewSchema, ConfirmAnswerResponseSchema } from '@studyforge/shared/contracts';
import { ExamProfile } from '@studyforge/quiz/domain';
import { FakeClock, FakeIds, FakeSource, FakeStudent, InMemoryAttempts, makeProfile, makeQuestions, MIN, T0 } from '../../testing/support';
import { ConfirmAnswerUseCase } from './confirm-answer.use-case';
import { FinishExamAttemptUseCase } from './finish-exam-attempt.use-case';
import { GetExamAttemptResultUseCase } from './get-exam-attempt-result.use-case';
import { GetExamAttemptUseCase } from './get-exam-attempt.use-case';
import { SelectAnswerUseCase } from './select-answer.use-case';
import { StartExamAttemptUseCase } from './start-exam-attempt.use-case';

function setup() {
  const source = new FakeSource();
  const repository = new InMemoryAttempts();
  const clock = new FakeClock();
  const student = new FakeStudent();
  const ids = new FakeIds();
  return {
    repository,
    clock,
    student,
    start: new StartExamAttemptUseCase(source, repository, ids, clock, student),
    get: new GetExamAttemptUseCase(repository, clock, student),
    select: new SelectAnswerUseCase(repository, clock, student),
    confirm: new ConfirmAnswerUseCase(repository, clock, student),
    finish: new FinishExamAttemptUseCase(repository, clock, student),
    result: new GetExamAttemptResultUseCase(repository, clock, student),
  };
}
type Ctx = ReturnType<typeof setup>;

const code = (result: { isErr(): boolean; error?: { code: string } }) => (result.isErr() ? result.error?.code : 'OK');
async function startAttempt(ctx: Ctx, mode: 'STUDY' | 'EXAM') {
  return (await ctx.start.execute({ mode })).getOrThrow();
}
const mark = (ctx: Ctx, attemptId: string, questionId: string, ...letters: string[]) =>
  letters.reduce((p, letter) => p.then(() => ctx.select.execute({ attemptId, questionId, letter })), Promise.resolve<unknown>(null));

describe('StartExamAttemptUseCase', () => {
  it('starts a study attempt and returns a view that passes ExamAttemptViewSchema', async () => {
    const ctx = setup();
    const view = await startAttempt(ctx, 'STUDY');
    expect(ExamAttemptViewSchema.safeParse(view).success).toBe(true);
    expect(view).toMatchObject({ mode: 'STUDY', guideVersion: 'ficticia-1', durationMinutes: 10 });
    expect(view.progress).toMatchObject({ status: 'ANSWERING', deadlineAt: null, currentIndex: 0, serverNow: T0 });
    expect(view.questions.map((q) => q.id)).toEqual(['q1', 'q2', 'q3', 'q4']);
    expect(view.domains).toEqual([{ id: 'D1', name: 'Domínio 1' }, { id: 'D2', name: 'Domínio 2' }]);
    expect(ctx.repository.items.size).toBe(1);
  });

  it('starts an exam attempt with the deadline = now + the duration', async () => {
    const ctx = setup();
    const view = await startAttempt(ctx, 'EXAM');
    expect(view.progress.deadlineAt).toBe(T0 + 10 * MIN);
  });

  it('NEVER puts isCorrect or an explanation in the view', async () => {
    const ctx = setup();
    const json = JSON.stringify(await startAttempt(ctx, 'EXAM'));
    expect(json).not.toContain('isCorrect');
    expect(json).not.toContain('explanation');
    expect(json).not.toContain('EXPLICACAO-SECRETA');
  });

  it('uses an unpredictable-id port (the id comes from the generator) and the student of the request as the owner', async () => {
    const ctx = setup();
    const view = await startAttempt(ctx, 'STUDY');
    expect(view.attemptId).toBe('attempt-1');
    expect(ctx.repository.items.get('attempt-1')?.state.owner).toMatchObject({ kind: 'GENERAL' });
    expect(ctx.repository.items.get('attempt-1')?.state.owner.studentId.value).toBe('student-1');
  });

  it('keeps two attempts apart', async () => {
    const ctx = setup();
    const first = await startAttempt(ctx, 'STUDY');
    const second = await startAttempt(ctx, 'EXAM');
    expect(first.attemptId).not.toBe(second.attemptId);
    expect(ctx.repository.items.size).toBe(2);
  });
});

describe('GetExamAttemptUseCase', () => {
  it('returns the view of an existing attempt, with the answers marked so far', async () => {
    const ctx = setup();
    const { attemptId } = await startAttempt(ctx, 'EXAM');
    await mark(ctx, attemptId, 'q1', 'B');
    const view = (await ctx.get.execute({ attemptId })).getOrThrow();
    expect(view.progress.answers).toEqual({ q1: ['B'] });
  });

  it('answers "not found" for an unknown id and for a malformed (blank) id', async () => {
    const ctx = setup();
    expect(code(await ctx.get.execute({ attemptId: 'nope' }))).toBe('ATTEMPT_NOT_FOUND');
    expect(code(await ctx.get.execute({ attemptId: '  ' }))).toBe('ATTEMPT_NOT_FOUND');
  });

  it('answers "not found" (same error) when the attempt belongs to another student', async () => {
    const ctx = setup();
    const { attemptId } = await startAttempt(ctx, 'STUDY');
    ctx.student.id = 'student-2';
    expect(code(await ctx.get.execute({ attemptId }))).toBe('ATTEMPT_NOT_FOUND');
    expect(code(await ctx.select.execute({ attemptId, questionId: 'q1', letter: 'A' }))).toBe('ATTEMPT_NOT_FOUND');
    expect(code(await ctx.confirm.execute({ attemptId, questionId: 'q1' }))).toBe('ATTEMPT_NOT_FOUND');
    expect(code(await ctx.finish.execute({ attemptId }))).toBe('ATTEMPT_NOT_FOUND');
    expect(code(await ctx.result.execute({ attemptId }))).toBe('ATTEMPT_NOT_FOUND');
  });

  it('settles an expired exam when it is read: the view already comes FINISHED and is saved', async () => {
    const ctx = setup();
    const { attemptId } = await startAttempt(ctx, 'EXAM');
    const savesBefore = ctx.repository.saves;
    ctx.clock.now = T0 + 10 * MIN;
    const view = (await ctx.get.execute({ attemptId })).getOrThrow();
    expect(view.progress.status).toBe('FINISHED');
    expect(ctx.repository.saves).toBe(savesBefore + 1);
  });
});

describe('SelectAnswerUseCase', () => {
  it('marks a letter and returns the progress', async () => {
    const ctx = setup();
    const { attemptId } = await startAttempt(ctx, 'EXAM');
    const progress = (await ctx.select.execute({ attemptId, questionId: 'q3', letter: 'C' })).getOrThrow();
    expect(progress.answers).toEqual({ q3: ['C'] });
  });

  it('passes domain errors through: out-of-turn in study, unknown letter', async () => {
    const ctx = setup();
    const { attemptId } = await startAttempt(ctx, 'STUDY');
    expect(code(await ctx.select.execute({ attemptId, questionId: 'q2', letter: 'A' }))).toBe('NOT_CURRENT_QUESTION');
    expect(code(await ctx.select.execute({ attemptId, questionId: 'q1', letter: 'D' }))).toBe('UNKNOWN_LETTER');
  });

  it('refuses after the deadline and the attempt is finished by TIMEOUT with the answers given before', async () => {
    const ctx = setup();
    const { attemptId } = await startAttempt(ctx, 'EXAM');
    await mark(ctx, attemptId, 'q1', 'A');
    ctx.clock.now = T0 + 10 * MIN + 1;
    expect(code(await ctx.select.execute({ attemptId, questionId: 'q3', letter: 'C' }))).toBe('ATTEMPT_FINISHED');
    const result = (await ctx.result.execute({ attemptId })).getOrThrow();
    expect(result).toMatchObject({ finishedBy: 'TIMEOUT', correct: 1, total: 4 });
  });
});

describe('ConfirmAnswerUseCase — feedback do estudo', () => {
  it('confirms and returns the feedback with the correct letters and the explanation, valid for the contract', async () => {
    const ctx = setup();
    const { attemptId } = await startAttempt(ctx, 'STUDY');
    await mark(ctx, attemptId, 'q1', 'B');
    const response = (await ctx.confirm.execute({ attemptId, questionId: 'q1' })).getOrThrow();
    expect(ConfirmAnswerResponseSchema.safeParse(response).success).toBe(true);
    expect(response.feedback).toEqual({ questionId: 'q1', isCorrect: false, correctLetters: ['A'], explanation: 'EXPLICACAO-SECRETA-q1' });
    expect(response.progress).toMatchObject({ confirmed: ['q1'], currentIndex: 1 });
  });

  it('refuses to confirm without the exact number of letters, and in exam mode', async () => {
    const ctx = setup();
    const study = await startAttempt(ctx, 'STUDY');
    expect(code(await ctx.confirm.execute({ attemptId: study.attemptId, questionId: 'q1' }))).toBe('WRONG_ANSWER_COUNT');
    const exam = await startAttempt(ctx, 'EXAM');
    expect(code(await ctx.confirm.execute({ attemptId: exam.attemptId, questionId: 'q1' }))).toBe('NOT_STUDY_MODE');
  });

  it('does not reveal the explanation of a question before it is confirmed (not in the progress either)', async () => {
    const ctx = setup();
    const { attemptId } = await startAttempt(ctx, 'STUDY');
    const progress = (await ctx.select.execute({ attemptId, questionId: 'q1', letter: 'A' })).getOrThrow();
    expect(JSON.stringify(progress)).not.toContain('EXPLICACAO');
  });
});

describe('resultado com a pontuação oficial do guia', () => {
  it('passes the official passing score and the provider of the guide in the exam result, and not in the study result', async () => {
    const ctx = setup();
    const profile = ExamProfile.create({ ...makeProfile().props, officialPassingScore: '700 de 1.000' }).getOrThrow();
    const source = { loadGeneralExam: async () => ({ profile, questions: makeQuestions(profile) }) };
    const start = new StartExamAttemptUseCase(source, ctx.repository, new FakeIds(), ctx.clock, ctx.student);
    const exam = (await start.execute({ mode: 'EXAM' })).getOrThrow();
    const result = (await ctx.finish.execute({ attemptId: exam.attemptId })).getOrThrow();
    expect(result).toMatchObject({ passingScorePercent: 50, officialPassingScore: '700 de 1.000', certificationProvider: 'Exemplo' });
    const study = (await start.execute({ mode: 'STUDY' })).getOrThrow();
    expect(study.attemptId).not.toBe(exam.attemptId);
  });
});

describe('FinishExamAttemptUseCase e GetExamAttemptResultUseCase', () => {
  it('finishes an exam and returns pass/fail and every explanation, valid for the contract', async () => {
    const ctx = setup();
    const { attemptId } = await startAttempt(ctx, 'EXAM');
    await mark(ctx, attemptId, 'q1', 'A');
    await mark(ctx, attemptId, 'q2', 'B', 'D');
    const result = (await ctx.finish.execute({ attemptId })).getOrThrow();
    expect(ExamAttemptResultSchema.safeParse(result).success).toBe(true);
    expect(result).toMatchObject({ mode: 'EXAM', finishedBy: 'USER', correct: 2, total: 4, percent: 50, passed: true, passingScorePercent: 50, officialPassingScore: null, certificationProvider: 'Exemplo' });
    expect(result.review).toHaveLength(4);
    expect(result.review?.[0].explanation).toBe('EXPLICACAO-SECRETA-q1');
    expect(result.byDomain.map((d) => [d.domainId, d.correct, d.total])).toEqual([['D1', 2, 2], ['D2', 0, 2]]);
  });

  it('a study attempt can only finish after every question is confirmed; its result has no pass/fail nor review', async () => {
    const ctx = setup();
    const { attemptId } = await startAttempt(ctx, 'STUDY');
    expect(code(await ctx.finish.execute({ attemptId }))).toBe('STUDY_INCOMPLETE');
    for (const [id, letters] of [['q1', ['A']], ['q2', ['B', 'D']], ['q3', ['C']], ['q4', ['A', 'B']]] as const) {
      await mark(ctx, attemptId, id, ...letters);
      (await ctx.confirm.execute({ attemptId, questionId: id })).getOrThrow();
    }
    const result = (await ctx.finish.execute({ attemptId })).getOrThrow();
    expect(result).toMatchObject({ mode: 'STUDY', correct: 4, total: 4, percent: 100, passed: null, passingScorePercent: null, officialPassingScore: null, certificationProvider: null, review: null });
  });

  it('the result is not available before the attempt is finished', async () => {
    const ctx = setup();
    const { attemptId } = await startAttempt(ctx, 'EXAM');
    expect(code(await ctx.result.execute({ attemptId }))).toBe('ATTEMPT_NOT_FINISHED');
  });

  it('a finished attempt cannot be finished again nor changed (the result stays the same)', async () => {
    const ctx = setup();
    const { attemptId } = await startAttempt(ctx, 'EXAM');
    const first = (await ctx.finish.execute({ attemptId })).getOrThrow();
    expect(code(await ctx.finish.execute({ attemptId }))).toBe('ATTEMPT_FINISHED');
    expect(code(await ctx.select.execute({ attemptId, questionId: 'q1', letter: 'A' }))).toBe('ATTEMPT_FINISHED');
    expect((await ctx.result.execute({ attemptId })).getOrThrow()).toEqual(first);
  });
});
