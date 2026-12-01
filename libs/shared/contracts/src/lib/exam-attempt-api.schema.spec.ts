import {
  AttemptProgressSchema,
  ConfirmAnswerRequestSchema,
  ConfirmAnswerResponseSchema,
  ExamAttemptResultSchema,
  ExamAttemptViewSchema,
  ExamQuestionViewSchema,
  QuestionFeedbackSchema,
  SelectAnswerRequestSchema,
  StartExamAttemptRequestSchema,
  StartGeneralExamRequestSchema,
  DomainShortageSchema,
} from './exam-attempt-api.schema';

const progress = { status: 'ANSWERING', answers: { q1: ['A'] }, confirmed: [], currentIndex: 0, deadlineAt: null, serverNow: 1_700_000_000_000 };
const questionView = {
  id: 'q1',
  domainId: 'D1',
  format: { alternatives: 4, correct: 1 },
  statement: 'Enunciado?',
  alternatives: [
    { letter: 'A', text: 'a' },
    { letter: 'B', text: 'b' },
  ],
};
const feedback = { questionId: 'q1', isCorrect: true, correctLetters: ['A'], explanation: 'Porque sim.' };
const view = {
  attemptId: 'b7d8f2a0-1c2e-4f56-9d0a-3e4f5a6b7c8d',
  mode: 'EXAM',
  certification: { provider: 'Exemplo', name: 'Fictícia', code: 'FIC-01' },
  guideVersion: 'ficticia-1',
  durationMinutes: 30,
  domains: [{ id: 'D1', name: 'Domínio 1' }],
  questions: [questionView],
  progress: { ...progress, deadlineAt: 1_700_001_800_000 },
};
const result = {
  mode: 'EXAM',
  finishedBy: 'USER',
  correct: 18,
  total: 25,
  percent: 72,
  passed: true,
  passingScorePercent: 70,
  officialPassingScore: '700 de 1.000',
  certificationProvider: 'Exemplo',
  byDomain: [{ domainId: 'D1', name: 'D1', correct: 9, total: 10, percent: 90 }],
  review: [{ ...feedback, selectedLetters: ['A'] }],
};
const ok = (schema: { safeParse(v: unknown): { success: boolean } }, value: unknown) => schema.safeParse(value).success;

describe('ExamQuestionViewSchema — a questão que vai para o navegador', () => {
  it('accepts a question view and returns it unchanged', () => {
    expect(ExamQuestionViewSchema.parse(questionView)).toEqual(questionView);
  });
  it('REJECTS isCorrect on an alternative: the answer key never travels with the question', () => {
    const leaky = { ...questionView, alternatives: [{ letter: 'A', text: 'a', isCorrect: true }] };
    expect(ok(ExamQuestionViewSchema, leaky)).toBe(false);
  });
  it('REJECTS an explanation on the question', () => {
    expect(ok(ExamQuestionViewSchema, { ...questionView, explanation: 'não antes da hora' })).toBe(false);
  });
  it('rejects a blank statement, an empty alternatives list and a lowercase letter', () => {
    expect(ok(ExamQuestionViewSchema, { ...questionView, statement: ' ' })).toBe(false);
    expect(ok(ExamQuestionViewSchema, { ...questionView, alternatives: [] })).toBe(false);
    expect(ok(ExamQuestionViewSchema, { ...questionView, alternatives: [{ letter: 'a', text: 'a' }] })).toBe(false);
  });
});

describe('AttemptProgressSchema e ExamAttemptViewSchema', () => {
  it('accepts a progress of a study attempt (no deadline) and of an exam attempt (with deadline)', () => {
    expect(AttemptProgressSchema.parse(progress)).toEqual(progress);
    expect(ok(AttemptProgressSchema, { ...progress, deadlineAt: 1_700_001_800_000 })).toBe(true);
  });
  it('rejects an unknown status, a negative index and a non-integer time', () => {
    expect(ok(AttemptProgressSchema, { ...progress, status: 'PAUSED' })).toBe(false);
    expect(ok(AttemptProgressSchema, { ...progress, currentIndex: -1 })).toBe(false);
    expect(ok(AttemptProgressSchema, { ...progress, serverNow: 1.5 })).toBe(false);
  });
  it('accepts a complete attempt view and returns it unchanged', () => {
    expect(ExamAttemptViewSchema.parse(view)).toEqual(view);
  });
  it('requires the domains (id and name) to show the domain of each question', () => {
    expect(ok(ExamAttemptViewSchema, { ...view, domains: [] })).toBe(false);
    expect(ok(ExamAttemptViewSchema, { ...view, domains: [{ id: 'D1', name: ' ' }] })).toBe(false);
    const withoutDomains: Record<string, unknown> = { ...view };
    delete withoutDomains['domains'];
    expect(ok(ExamAttemptViewSchema, withoutDomains)).toBe(false);
  });
  it('rejects a view without questions, without attemptId and with a duration below 1', () => {
    expect(ok(ExamAttemptViewSchema, { ...view, questions: [] })).toBe(false);
    expect(ok(ExamAttemptViewSchema, { ...view, attemptId: '' })).toBe(false);
    expect(ok(ExamAttemptViewSchema, { ...view, durationMinutes: 0 })).toBe(false);
  });
  it('rejects a view whose question leaks the answer key', () => {
    const leaky = { ...view, questions: [{ ...questionView, alternatives: [{ letter: 'A', text: 'a', isCorrect: true }] }] };
    expect(ok(ExamAttemptViewSchema, leaky)).toBe(false);
  });
});

describe('requisições', () => {
  it('accepts the mode STUDY and EXAM, and rejects any other', () => {
    expect(ok(StartExamAttemptRequestSchema, { mode: 'STUDY' })).toBe(true);
    expect(ok(StartExamAttemptRequestSchema, { mode: 'EXAM' })).toBe(true);
    expect(ok(StartExamAttemptRequestSchema, { mode: 'study' })).toBe(false);
    expect(ok(StartExamAttemptRequestSchema, {})).toBe(false);
  });
  it('requires a non-blank questionId and a single uppercase letter to select', () => {
    expect(SelectAnswerRequestSchema.parse({ questionId: 'q1', letter: 'B' })).toEqual({ questionId: 'q1', letter: 'B' });
    expect(ok(SelectAnswerRequestSchema, { questionId: ' ', letter: 'B' })).toBe(false);
    expect(ok(SelectAnswerRequestSchema, { questionId: 'q1', letter: 'b' })).toBe(false);
    expect(ok(SelectAnswerRequestSchema, { questionId: 'q1', letter: 'AB' })).toBe(false);
  });
  it('requires a non-blank questionId to confirm', () => {
    expect(ok(ConfirmAnswerRequestSchema, { questionId: 'q1' })).toBe(true);
    expect(ok(ConfirmAnswerRequestSchema, {})).toBe(false);
  });
});

describe('feedback e resultado', () => {
  it('accepts a feedback and requires a non-blank explanation and at least one correct letter', () => {
    expect(QuestionFeedbackSchema.parse(feedback)).toEqual(feedback);
    expect(ok(QuestionFeedbackSchema, { ...feedback, explanation: '  ' })).toBe(false);
    expect(ok(QuestionFeedbackSchema, { ...feedback, correctLetters: [] })).toBe(false);
  });
  it('accepts the confirm response (progress + feedback)', () => {
    expect(ok(ConfirmAnswerResponseSchema, { progress, feedback })).toBe(true);
    expect(ok(ConfirmAnswerResponseSchema, { progress })).toBe(false);
  });
  it('accepts an exam result with pass/fail and the review', () => {
    expect(ExamAttemptResultSchema.parse(result)).toEqual(result);
  });
  it('accepts a study result with passed, passingScorePercent and review null', () => {
    expect(ok(ExamAttemptResultSchema, { ...result, mode: 'STUDY', passed: null, passingScorePercent: null, officialPassingScore: null, certificationProvider: null, review: null })).toBe(true);
  });
  it('requires officialPassingScore and certificationProvider (free text or null, never missing nor blank)', () => {
    for (const key of ['officialPassingScore', 'certificationProvider']) {
      const missing: Record<string, unknown> = { ...result };
      delete missing[key];
      expect(ok(ExamAttemptResultSchema, missing)).toBe(false);
      expect(ok(ExamAttemptResultSchema, { ...result, [key]: '  ' })).toBe(false);
      expect(ok(ExamAttemptResultSchema, { ...result, [key]: null })).toBe(true);
      expect((ExamAttemptResultSchema.parse(result) as Record<string, unknown>)[key]).toBe(key === 'officialPassingScore' ? '700 de 1.000' : 'Exemplo');
    }
  });
  it('requires passingScorePercent (it may be null, but not missing) and keeps it as an integer percent from 0 to 100', () => {
    const missing: Record<string, unknown> = { ...result };
    delete missing['passingScorePercent'];
    expect(ok(ExamAttemptResultSchema, missing)).toBe(false);
    expect(ok(ExamAttemptResultSchema, { ...result, passingScorePercent: 101 })).toBe(false);
    expect(ok(ExamAttemptResultSchema, { ...result, passingScorePercent: 69.5 })).toBe(false);
    expect(ok(ExamAttemptResultSchema, { ...result, passingScorePercent: '70' })).toBe(false);
    expect((ExamAttemptResultSchema.parse(result) as Record<string, unknown>)['passingScorePercent']).toBe(70);
  });
  it('accepts a timeout and rejects an unknown finishedBy and a percent above 100', () => {
    expect(ok(ExamAttemptResultSchema, { ...result, finishedBy: 'TIMEOUT' })).toBe(true);
    expect(ok(ExamAttemptResultSchema, { ...result, finishedBy: 'ADMIN' })).toBe(false);
    expect(ok(ExamAttemptResultSchema, { ...result, percent: 101 })).toBe(false);
  });
  it('does not check arithmetic between fields (that is domain): correct above total still passes the contract', () => {
    expect(ok(ExamAttemptResultSchema, { ...result, correct: 30, total: 25 })).toBe(true);
  });
});

describe('StartGeneralExamRequestSchema', () => {
  const valid = { certificationCode: 'FIC-01', size: 25, mode: 'STUDY' };
  it('accepts a certification code, an integer size and a mode', () => {
    expect(StartGeneralExamRequestSchema.safeParse(valid).success).toBe(true);
    expect(StartGeneralExamRequestSchema.safeParse({ ...valid, mode: 'EXAM' }).success).toBe(true);
  });
  it.each([
    ['no certification', { ...valid, certificationCode: undefined }],
    ['a blank certification', { ...valid, certificationCode: '  ' }],
    ['no size', { ...valid, size: undefined }],
    ['a size of 0', { ...valid, size: 0 }],
    ['a fractional size', { ...valid, size: 2.5 }],
    ['a size as text', { ...valid, size: '25' }],
    ['an unknown mode', { ...valid, mode: 'PRACTICE' }],
    ['no mode', { ...valid, mode: undefined }],
  ])('rejects %s', (_name, body) => {
    expect(StartGeneralExamRequestSchema.safeParse(body).success).toBe(false);
  });
});

describe('DomainShortageSchema', () => {
  const valid = { domainId: 'D1', domainName: 'Primeiro', quota: 8, available: 5, missing: 3 };
  it('accepts a domain that falls short', () => {
    expect(DomainShortageSchema.safeParse(valid).success).toBe(true);
  });
  it('rejects a shortage of 0 (it would not be a shortage) and negative numbers', () => {
    expect(DomainShortageSchema.safeParse({ ...valid, missing: 0 }).success).toBe(false);
    expect(DomainShortageSchema.safeParse({ ...valid, available: -1 }).success).toBe(false);
  });
});
