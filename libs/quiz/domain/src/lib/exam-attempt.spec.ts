import { EntityId, OrganizationId } from '@studyforge/shared/domain';
import { fullExamQuestions, profileProps } from '../testing/fixtures';
import { ExamAttempt, type AttemptOwner, type ExamMode } from './exam-attempt';
import { ExamProfile } from './exam-profile';
import type { ExamQuestion } from './exam-question';
import type { InvalidExamCode, InvalidExamError } from './invalid-exam.error';

const profile = ExamProfile.create(profileProps()).getOrThrow();
const questions = fullExamQuestions(profile);
const student = EntityId.create('student-1');
const general: AttemptOwner = { kind: 'GENERAL', studentId: student };
const mentor: AttemptOwner = { kind: 'MENTOR', studentId: student, organizationId: OrganizationId.create('org-1') };
const T0 = 1_000_000;
const MIN = 60_000;

const start = (mode: ExamMode, owner: AttemptOwner = general, qs: readonly ExamQuestion[] = questions, p: ExamProfile = profile) =>
  ExamAttempt.start({ id: EntityId.create('attempt-1'), owner, profile: p, questions: qs, mode, now: T0 }).getOrThrow();
const errorCode = (result: { isErr(): boolean; error?: InvalidExamError }): InvalidExamCode | 'OK' => (result.isErr() ? (result.error?.code as InvalidExamCode) : 'OK');
const ids = questions.map((q) => q.props.id);
const correct = (q: ExamQuestion) => q.props.alternatives.filter((a) => a.isCorrect).map((a) => a.letter);
const wrong = (q: ExamQuestion) => q.props.alternatives.find((a) => !a.isCorrect)?.letter as string;

/** Estudo: seleciona as corretas e confirma, da primeira até a `count`-ésima questão. */
function studyThrough(attempt: ExamAttempt, count: number, now = T0): ExamAttempt {
  let current = attempt;
  for (const q of questions.slice(0, count)) {
    for (const letter of correct(q)) {
      current = current.select(q.props.id, letter, now).getOrThrow();
    }
    current = current.confirm(q.props.id, now).getOrThrow();
  }
  return current;
}

describe('ExamAttempt — início e dono', () => {
  it('starts a study attempt with no deadline, no answers and the guide version of the profile', () => {
    const attempt = start('STUDY');
    expect(attempt.state.mode).toBe('STUDY');
    expect(attempt.state.deadlineAt).toBeNull();
    expect(attempt.state.answers).toEqual({});
    expect(attempt.state.guideVersion).toBe('ficticia-1');
    expect(attempt.isFinished).toBe(false);
  });

  it('starts an exam attempt with a deadline = start + scaled duration (25 of 25, 30 min -> 30 min)', () => {
    const attempt = start('EXAM');
    expect(attempt.state.durationMinutes).toBe(30);
    expect(attempt.state.deadlineAt).toBe(T0 + 30 * MIN);
  });

  it('scales the duration by the exam size: 25 of 65 with 90 minutes -> 35 minutes', () => {
    const big = ExamProfile.create(profileProps({ totalQuestions: 65, examSizes: [25, 65], durationMinutes: 90 })).getOrThrow();
    const attempt = start('EXAM', general, questions, big);
    expect(attempt.state.durationMinutes).toBe(35);
    expect(attempt.state.deadlineAt).toBe(T0 + 35 * MIN);
  });

  it('scales a mentor exam of 5 questions: ceil(30 x 5 / 25) = 6 minutes', () => {
    const attempt = start('EXAM', mentor, questions.slice(0, 5));
    expect(attempt.state.durationMinutes).toBe(6);
  });

  it('rejects an unknown mode', () => {
    const result = ExamAttempt.start({ id: EntityId.create('a'), owner: general, profile, questions, mode: 'OTHER' as ExamMode, now: T0 });
    expect(errorCode(result)).toBe('INVALID_MODE');
  });

  it('rejects a general exam whose composition does not match the quotas', () => {
    const result = ExamAttempt.start({ id: EntityId.create('a'), owner: general, profile, questions: questions.slice(0, 24), mode: 'STUDY', now: T0 });
    expect(errorCode(result)).toBe('SIZE_NOT_OFFERED');
  });

  it('rejects a non-finite start time', () => {
    const result = ExamAttempt.start({ id: EntityId.create('a'), owner: general, profile, questions, mode: 'STUDY', now: Number.NaN });
    expect(errorCode(result)).toBe('INVALID_TIME');
  });

  it('keeps a snapshot of the questions: changing the source list afterwards does not change the attempt', () => {
    const source = [...questions];
    const attempt = start('STUDY', general, source);
    source.length = 0;
    expect(attempt.state.questions).toHaveLength(25);
  });

  describe('dono da tentativa (CLAUDE.md, regra 6)', () => {
    it('a mentor attempt carries the organizationId', () => {
      const attempt = start('STUDY', mentor, questions.slice(0, 5));
      expect(attempt.state.owner.kind).toBe('MENTOR');
      expect((attempt.state.owner as { organizationId: OrganizationId }).organizationId.value).toBe('org-1');
    });
    it('a mentor attempt without organizationId is rejected', () => {
      const owner = { kind: 'MENTOR', studentId: student } as unknown as AttemptOwner;
      expect(errorCode(ExamAttempt.start({ id: EntityId.create('a'), owner, profile, questions, mode: 'STUDY', now: T0 }))).toBe('ORGANIZATION_REQUIRED');
    });
    it('a general attempt belongs to the student and refuses an organizationId', () => {
      const owner = { kind: 'GENERAL', studentId: student, organizationId: OrganizationId.create('org-1') } as unknown as AttemptOwner;
      expect(errorCode(ExamAttempt.start({ id: EntityId.create('a'), owner, profile, questions, mode: 'STUDY', now: T0 }))).toBe('GENERAL_ATTEMPT_WITH_ORGANIZATION');
    });
    it('an attempt without a student is rejected', () => {
      const owner = { kind: 'GENERAL' } as unknown as AttemptOwner;
      expect(errorCode(ExamAttempt.start({ id: EntityId.create('a'), owner, profile, questions, mode: 'STUDY', now: T0 }))).toBe('STUDENT_REQUIRED');
    });
  });
});

describe('ExamAttempt — modo estudo', () => {
  it('starts on the first question', () => {
    expect(start('STUDY').currentQuestionIndex).toBe(0);
  });

  it('accepts a selection only on the current question', () => {
    const attempt = start('STUDY');
    expect(errorCode(attempt.select(ids[1], 'A', T0))).toBe('NOT_CURRENT_QUESTION');
    expect(errorCode(attempt.select(ids[0], 'A', T0))).toBe('OK');
  });

  it('replaces the letter on a 1-correct question and toggles with a limit on a 2-correct question', () => {
    const attempt = start('STUDY');
    expect(attempt.select(ids[0], 'A', T0).getOrThrow().select(ids[0], 'C', T0).getOrThrow().state.answers[ids[0]]).toEqual(['C']);
    // a questão de 2 corretas: D1-1 é a 2ª questão
    const afterFirst = studyThrough(attempt, 1);
    let current = afterFirst.select(ids[1], 'A', T0).getOrThrow().select(ids[1], 'C', T0).getOrThrow();
    expect(current.state.answers[ids[1]]).toEqual(['A', 'C']);
    current = current.select(ids[1], 'E', T0).getOrThrow(); // acima do limite: ignora
    expect(current.state.answers[ids[1]]).toEqual(['A', 'C']);
    current = current.select(ids[1], 'A', T0).getOrThrow(); // desmarca
    expect(current.state.answers[ids[1]]).toEqual(['C']);
  });

  it('rejects an unknown question and an unknown letter', () => {
    const attempt = start('STUDY');
    expect(errorCode(attempt.select('nope', 'A', T0))).toBe('UNKNOWN_QUESTION');
    expect(errorCode(attempt.select(ids[0], 'Z', T0))).toBe('UNKNOWN_LETTER');
    expect(errorCode(attempt.select(ids[0], 'E', T0))).toBe('UNKNOWN_LETTER'); // a 1ª questão só tem A–D
  });

  it('confirms only with exactly the number of letters of the format', () => {
    const attempt = start('STUDY');
    expect(errorCode(attempt.confirm(ids[0], T0))).toBe('WRONG_ANSWER_COUNT');
    expect(errorCode(attempt.select(ids[0], 'A', T0).getOrThrow().confirm(ids[0], T0))).toBe('OK');
    const second = studyThrough(attempt, 1).select(ids[1], 'A', T0).getOrThrow();
    expect(errorCode(second.confirm(ids[1], T0))).toBe('WRONG_ANSWER_COUNT');
  });

  it('locks the answer after the feedback and moves to the next question', () => {
    const confirmed = studyThrough(start('STUDY'), 1);
    expect(confirmed.currentQuestionIndex).toBe(1);
    expect(errorCode(confirmed.select(ids[0], 'B', T0))).toBe('QUESTION_LOCKED');
    expect(errorCode(confirmed.confirm(ids[0], T0))).toBe('QUESTION_LOCKED');
  });

  it('gives no feedback before confirming, and gives the correct letters and the explanation after', () => {
    const attempt = start('STUDY');
    expect(errorCode(attempt.feedbackFor(ids[0]))).toBe('FEEDBACK_NOT_AVAILABLE');
    const withAnswer = attempt.select(ids[0], wrong(questions[0]), T0).getOrThrow();
    expect(errorCode(withAnswer.feedbackFor(ids[0]))).toBe('FEEDBACK_NOT_AVAILABLE');
    const confirmed = withAnswer.confirm(ids[0], T0).getOrThrow();
    expect(confirmed.feedbackFor(ids[0]).getOrThrow()).toEqual({ questionId: ids[0], isCorrect: false, correctLetters: ['A'], explanation: 'Porque A é a correta.' });
  });

  it('has no time limit: nothing expires, however late', () => {
    const attempt = start('STUDY');
    expect(attempt.settle(T0 + 10_000 * MIN)).toBe(attempt);
    expect(errorCode(attempt.select(ids[0], 'A', T0 + 10_000 * MIN))).toBe('OK');
  });

  it('finishes only after every question is confirmed, and then shows score without pass/fail nor review', () => {
    const attempt = studyThrough(start('STUDY'), 24);
    expect(errorCode(attempt.finish(T0))).toBe('STUDY_INCOMPLETE');
    const full = studyThrough(start('STUDY'), 25);
    const outcome = full.finish(T0 + 5).getOrThrow().outcome().getOrThrow();
    expect(outcome).toMatchObject({ mode: 'STUDY', passed: null, passingScorePercent: null, officialPassingScore: null, certificationProvider: null, review: null, finishedBy: 'USER' });
    expect(outcome.score).toMatchObject({ correct: 25, total: 25, percent: 100 });
    expect(outcome.score.byDomain).toHaveLength(4);
  });
});

describe('ExamAttempt — modo prova', () => {
  it('lets the student answer any question in any order and change answers freely', () => {
    let attempt = start('EXAM');
    attempt = attempt.select(ids[10], 'B', T0).getOrThrow().select(ids[0], 'A', T0).getOrThrow().select(ids[10], 'C', T0).getOrThrow();
    expect(attempt.state.answers[ids[10]]).toEqual(['C']);
    expect(attempt.state.answers[ids[0]]).toEqual(['A']);
  });

  it('does not confirm nor give feedback while answering', () => {
    const attempt = start('EXAM').select(ids[0], 'A', T0).getOrThrow();
    expect(errorCode(attempt.confirm(ids[0], T0))).toBe('NOT_STUDY_MODE');
    expect(errorCode(attempt.feedbackFor(ids[0]))).toBe('FEEDBACK_NOT_AVAILABLE');
    expect(errorCode(attempt.outcome())).toBe('ATTEMPT_NOT_FINISHED');
  });

  it('finishes by the user and shows pass/fail and every explanation', () => {
    let attempt = start('EXAM');
    for (const q of questions.slice(0, 18)) {
      for (const letter of correct(q)) {
        attempt = attempt.select(q.props.id, letter, T0).getOrThrow();
      }
    }
    const outcome = attempt.finish(T0 + MIN).getOrThrow().outcome().getOrThrow();
    expect(outcome).toMatchObject({ mode: 'EXAM', passed: true, passingScorePercent: 70, finishedBy: 'USER' });
    expect(outcome.score.correct).toBe(18);
    expect(outcome.review).toHaveLength(25);
    expect(outcome.review?.[0]).toMatchObject({ questionId: ids[0], isCorrect: true, selectedLetters: ['A'], explanation: 'Porque A é a correta.' });
    expect(outcome.review?.[24]).toMatchObject({ isCorrect: false, selectedLetters: [] });
  });

  it('shows the passing score of the profile together with the verdict, also when the exam ends by TIMEOUT', () => {
    const timedOut = start('EXAM').settle(T0 + 30 * MIN).outcome().getOrThrow();
    expect(timedOut).toMatchObject({ passed: false, passingScorePercent: 70, finishedBy: 'TIMEOUT' });
  });

  it('shows the official passing score and the provider of the guide next to the passing score, in the exam mode', () => {
    const withGuide = ExamProfile.create(profileProps({ officialPassingScore: '700 de 1.000', certification: { provider: 'Nuvem Fictícia', name: 'N', code: 'FIC-01' } })).getOrThrow();
    const outcome = start('EXAM', general, questions, withGuide).finish(T0).getOrThrow().outcome().getOrThrow();
    expect(outcome).toMatchObject({ passingScorePercent: 70, officialPassingScore: '700 de 1.000', certificationProvider: 'Nuvem Fictícia' });
  });

  it('has no official passing score when the guide did not give one, but still names the provider', () => {
    const outcome = start('EXAM').finish(T0).getOrThrow().outcome().getOrThrow();
    expect(outcome).toMatchObject({ officialPassingScore: null, certificationProvider: 'Exemplo' });
  });

  it('shows the passing score of the profile in use (not a fixed number)', () => {
    const strict = ExamProfile.create(profileProps({ passingScorePercent: 85 })).getOrThrow();
    const outcome = start('EXAM', general, questions, strict).finish(T0).getOrThrow().outcome().getOrThrow();
    expect(outcome).toMatchObject({ passingScorePercent: 85 });
  });

  it('fails with 17 of 25 against the 70% cut', () => {
    let attempt = start('EXAM');
    for (const q of questions.slice(0, 17)) {
      for (const letter of correct(q)) {
        attempt = attempt.select(q.props.id, letter, T0).getOrThrow();
      }
    }
    expect(attempt.finish(T0).getOrThrow().outcome().getOrThrow().passed).toBe(false);
  });

  describe('prazo e envio automático', () => {
    const deadline = T0 + 30 * MIN;
    it('accepts an answer one millisecond before the deadline and refuses it at the deadline', () => {
      const attempt = start('EXAM');
      expect(errorCode(attempt.select(ids[0], 'A', deadline - 1))).toBe('OK');
      expect(errorCode(attempt.select(ids[0], 'A', deadline))).toBe('DEADLINE_PASSED');
    });
    it('settle before the deadline returns the same attempt; at the deadline it finishes by TIMEOUT keeping the answers given', () => {
      const answered = start('EXAM').select(ids[0], 'A', T0).getOrThrow();
      expect(answered.settle(deadline - 1)).toBe(answered);
      const settled = answered.settle(deadline + 5 * MIN);
      expect(settled.isFinished).toBe(true);
      expect(settled.state.finishedBy).toBe('TIMEOUT');
      expect(settled.state.finishedAt).toBe(deadline);
      expect(settled.outcome().getOrThrow()).toMatchObject({ finishedBy: 'TIMEOUT', passed: false });
      expect(settled.outcome().getOrThrow().score.correct).toBe(1);
    });
    it('finishing after the deadline records TIMEOUT, not USER', () => {
      expect(start('EXAM').finish(deadline + 1).getOrThrow().state.finishedBy).toBe('TIMEOUT');
    });
    it('after the timeout nothing else is accepted', () => {
      const settled = start('EXAM').settle(deadline);
      expect(errorCode(settled.select(ids[0], 'A', deadline))).toBe('ATTEMPT_FINISHED');
    });
  });
});

describe('ExamAttempt — tentativa finalizada não muda (REGRAS_DO_PRODUTO, seção 10)', () => {
  it('refuses select, confirm and finish', () => {
    const finished = start('EXAM').finish(T0).getOrThrow();
    expect(errorCode(finished.select(ids[0], 'A', T0))).toBe('ATTEMPT_FINISHED');
    expect(errorCode(finished.confirm(ids[0], T0))).toBe('ATTEMPT_FINISHED');
    expect(errorCode(finished.finish(T0))).toBe('ATTEMPT_FINISHED');
  });
  it('is immutable: operations return new attempts and never change the original', () => {
    const base = start('EXAM');
    const changed = base.select(ids[0], 'A', T0).getOrThrow();
    expect(base.state.answers).toEqual({});
    expect(changed).not.toBe(base);
    expect(() => {
      (changed.state.answers as Record<string, string[]>)[ids[0]] = ['B'];
    }).toThrow();
  });
});

describe('ExamAttempt.restore — reidratar uma tentativa gravada (sem mudar nenhum comportamento)', () => {
  const restoreCode = (state: Parameters<typeof ExamAttempt.restore>[0]) => errorCode(ExamAttempt.restore(state));
  const withChanges = (attempt: ExamAttempt, changes: Record<string, unknown>) => ({ ...attempt.state, ...changes }) as Parameters<typeof ExamAttempt.restore>[0];

  it.each([
    ['a new study attempt', () => start('STUDY')],
    ['a study attempt halfway', () => studyThrough(start('STUDY'), 3)],
    ['a new exam attempt', () => start('EXAM')],
    ['an exam attempt with answers', () => start('EXAM').select(ids[0], 'A', T0).getOrThrow().select(ids[1], 'B', T0).getOrThrow()],
    ['a finished exam attempt', () => start('EXAM').finish(T0 + 1).getOrThrow()],
    ['an exam finished by timeout', () => start('EXAM').settle(T0 + 100 * MIN)],
    ['a finished study attempt', () => studyThrough(start('STUDY'), 25).finish(T0).getOrThrow()],
    ['a mentor attempt', () => start('STUDY', mentor)],
  ])('restores %s with the very same state', (_name, build) => {
    const original = build();
    const restored = ExamAttempt.restore(original.state).getOrThrow();
    expect(restored.state).toEqual(original.state);
    expect(restored.isFinished).toBe(original.isFinished);
    expect(restored.currentQuestionIndex).toBe(original.currentQuestionIndex);
  });

  it('a restored open attempt keeps working exactly like the original', () => {
    const restored = ExamAttempt.restore(start('EXAM').select(ids[0], 'A', T0).getOrThrow().state).getOrThrow();
    expect(restored.select(ids[1], 'A', T0 + 1).getOrThrow().state.answers).toMatchObject({ [ids[0]]: ['A'], [ids[1]]: ['A'] });
    expect(restored.finish(T0 + 1).getOrThrow().outcome().isOk()).toBe(true);
  });

  it('a restored finished attempt still cannot change (REGRAS 10)', () => {
    const restored = ExamAttempt.restore(start('EXAM').finish(T0).getOrThrow().state).getOrThrow();
    expect(errorCode(restored.select(ids[0], 'A', T0))).toBe('ATTEMPT_FINISHED');
    expect(errorCode(restored.finish(T0))).toBe('ATTEMPT_FINISHED');
  });

  it('restoring does not mutate nor share the given state', () => {
    const state = start('EXAM').state;
    const restored = ExamAttempt.restore({ ...state, answers: { [ids[0]]: ['A'] } }).getOrThrow();
    expect(state.answers).toEqual({});
    expect(() => {
      (restored.state.answers as Record<string, string[]>)[ids[0]] = ['B'];
    }).toThrow();
  });

  describe('refuses a state that could not have come from the aggregate', () => {
    it('owner: general with an organization, mentor without one, missing student', () => {
      expect(restoreCode(withChanges(start('STUDY'), { owner: { kind: 'GENERAL', studentId: student, organizationId: OrganizationId.create('org-1') } }))).toBe('GENERAL_ATTEMPT_WITH_ORGANIZATION');
      expect(restoreCode(withChanges(start('STUDY'), { owner: { kind: 'MENTOR', studentId: student } }))).toBe('ORGANIZATION_REQUIRED');
      expect(restoreCode(withChanges(start('STUDY'), { owner: { kind: 'GENERAL' } }))).toBe('STUDENT_REQUIRED');
    });
    it('mode and times', () => {
      expect(restoreCode(withChanges(start('STUDY'), { mode: 'OTHER' }))).toBe('INVALID_MODE');
      expect(restoreCode(withChanges(start('STUDY'), { startedAt: Number.NaN }))).toBe('INVALID_TIME');
    });
    it('deadline only in the exam mode', () => {
      expect(restoreCode(withChanges(start('EXAM'), { deadlineAt: null }))).toBe('INVALID_ATTEMPT_STATE');
      expect(restoreCode(withChanges(start('STUDY'), { deadlineAt: T0 + MIN }))).toBe('INVALID_ATTEMPT_STATE');
    });
    it('finish data must be both present or both absent, and finishedBy must be known', () => {
      expect(restoreCode(withChanges(start('EXAM'), { finishedAt: T0, finishedBy: null }))).toBe('INVALID_ATTEMPT_STATE');
      expect(restoreCode(withChanges(start('EXAM'), { finishedAt: null, finishedBy: 'USER' }))).toBe('INVALID_ATTEMPT_STATE');
      expect(restoreCode(withChanges(start('EXAM'), { finishedAt: T0, finishedBy: 'ROBOT' }))).toBe('INVALID_ATTEMPT_STATE');
    });
    it('the guide version and the duration must match the snapshot of the profile', () => {
      expect(restoreCode(withChanges(start('STUDY'), { guideVersion: 'outra' }))).toBe('INVALID_ATTEMPT_STATE');
      expect(restoreCode(withChanges(start('STUDY'), { durationMinutes: 1 }))).toBe('INVALID_ATTEMPT_STATE');
    });
    it('the questions must still compose a valid exam for the profile', () => {
      expect(restoreCode(withChanges(start('STUDY'), { questions: [] }))).toBe('EMPTY_EXAM');
      expect(restoreCode(withChanges(start('STUDY'), { questions: questions.slice(0, 24) }))).toBe('SIZE_NOT_OFFERED');
    });
    it('answers only for questions and letters of the snapshot, within the number of correct answers', () => {
      expect(restoreCode(withChanges(start('EXAM'), { answers: { inexistente: ['A'] } }))).toBe('UNKNOWN_QUESTION');
      expect(restoreCode(withChanges(start('EXAM'), { answers: { [ids[0]]: ['Z'] } }))).toBe('UNKNOWN_LETTER');
      expect(restoreCode(withChanges(start('EXAM'), { answers: { [ids[0]]: ['A', 'B'] } }))).toBe('INVALID_ATTEMPT_STATE');
    });
    it('confirmed only in study mode and always the first questions in order, with their answer complete', () => {
      expect(restoreCode(withChanges(start('EXAM'), { confirmed: [ids[0]] }))).toBe('INVALID_ATTEMPT_STATE');
      const studied = studyThrough(start('STUDY'), 2);
      expect(restoreCode(withChanges(studied, { confirmed: [ids[1], ids[0]] }))).toBe('INVALID_ATTEMPT_STATE');
      expect(restoreCode(withChanges(studied, { confirmed: [ids[0], ids[0]] }))).toBe('INVALID_ATTEMPT_STATE');
      expect(restoreCode(withChanges(studied, { answers: {} }))).toBe('INVALID_ATTEMPT_STATE');
    });
    it('a finished study attempt must have every question confirmed', () => {
      expect(restoreCode(withChanges(start('STUDY'), { finishedAt: T0, finishedBy: 'USER' }))).toBe('INVALID_ATTEMPT_STATE');
    });
  });
});
