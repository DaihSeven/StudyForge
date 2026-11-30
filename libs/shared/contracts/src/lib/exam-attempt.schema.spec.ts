import { ExamAnswersSchema, ExamDomainResultSchema, ExamModeSchema, ExamResultSchema } from './exam-attempt.schema';

describe('ExamModeSchema — modos estudo e prova (REGRAS 9)', () => {
  it.each(['STUDY', 'EXAM'])('accepts %s', (mode) => {
    expect(ExamModeSchema.parse(mode)).toBe(mode);
  });

  it.each(['study', 'exam', 'PROVA', 'ESTUDO', '', 1, null, undefined])('rejects %p', (mode) => {
    expect(ExamModeSchema.safeParse(mode).success).toBe(false);
  });
});

describe('ExamAnswersSchema — letras marcadas por questão', () => {
  it('accepts no answers at all (every question blank)', () => {
    expect(ExamAnswersSchema.parse({})).toEqual({});
  });

  it('accepts a record of question id to marked letters, including an emptied selection', () => {
    const answers = { q01: ['B'], q02: ['A', 'C'], q03: [] };
    expect(ExamAnswersSchema.parse(answers)).toEqual(answers);
  });

  it.each([
    [{ q01: 'A' }],
    [{ q01: ['a'] }],
    [{ q01: ['AB'] }],
    [{ q01: [1] }],
    [{ q01: null }],
    [null],
    [['A']],
    ['A'],
  ])('rejects %p', (answers) => {
    expect(ExamAnswersSchema.safeParse(answers).success).toBe(false);
  });

  it('does not check the ids or the letters against any question (domain rule)', () => {
    expect(ExamAnswersSchema.safeParse({ 'nao-existe': ['A', 'A', 'Z'] }).success).toBe(true);
  });
});

describe('ExamDomainResultSchema', () => {
  const domainResult = { domainId: 'd1', name: 'Conceitos', correct: 7, total: 10, percent: 70 };

  it('accepts a domain result and returns it unchanged', () => {
    expect(ExamDomainResultSchema.parse(domainResult)).toEqual(domainResult);
  });

  it.each(Object.keys(domainResult) as (keyof typeof domainResult)[])('rejects a domain result without %s', (key) => {
    const { [key]: _removed, ...rest } = domainResult;
    expect(ExamDomainResultSchema.safeParse(rest).success).toBe(false);
  });

  it.each([
    ['correct', -1],
    ['correct', 2.5],
    ['total', -1],
    ['total', '10'],
    ['percent', 101],
    ['percent', -1],
    ['percent', 66.7],
    ['domainId', ''],
    ['name', '  '],
  ])('rejects %s = %p', (key, value) => {
    expect(ExamDomainResultSchema.safeParse({ ...domainResult, [key]: value }).success).toBe(false);
  });
});

describe('ExamResultSchema — total, percentual, por domínio e aprovado (REGRAS 9 e 10)', () => {
  const result = {
    correct: 18,
    total: 25,
    percent: 72,
    passed: true,
    byDomain: [
      { domainId: 'd1', name: 'Conceitos', correct: 8, total: 10, percent: 80 },
      { domainId: 'd2', name: 'Segurança', correct: 10, total: 15, percent: 67 },
    ],
  };

  it('accepts a result and returns it unchanged', () => {
    expect(ExamResultSchema.parse(result)).toEqual(result);
  });

  it.each(Object.keys(result) as (keyof typeof result)[])('rejects a result without %s, pointing at the field', (key) => {
    const { [key]: _removed, ...rest } = result;
    const parsed = ExamResultSchema.safeParse(rest);
    expect(parsed.success).toBe(false);
    expect(!parsed.success && parsed.error.issues.some((issue) => issue.path[0] === key)).toBe(true);
  });

  it.each([
    ['correct', -1],
    ['correct', 2.5],
    ['total', -1],
    ['total', 2.5],
    ['percent', 101],
    ['percent', -1],
    ['percent', 71.5],
    ['passed', 'true'],
    ['passed', 1],
  ])('rejects %s = %p', (key, value) => {
    expect(ExamResultSchema.safeParse({ ...result, [key]: value }).success).toBe(false);
  });

  it('rejects a byDomain item that is incomplete or out of range', () => {
    expect(ExamResultSchema.safeParse({ ...result, byDomain: [{ domainId: 'd1', name: 'Conceitos' }] }).success).toBe(false);
    expect(ExamResultSchema.safeParse({ ...result, byDomain: [{ ...result.byDomain[0], percent: 150 }] }).success).toBe(false);
  });

  it('accepts 0 and 100 as percentages', () => {
    expect(ExamResultSchema.safeParse({ ...result, percent: 0 }).success).toBe(true);
    expect(ExamResultSchema.safeParse({ ...result, percent: 100 }).success).toBe(true);
  });

  it('does not check the arithmetic between fields (domain rules)', () => {
    expect(ExamResultSchema.safeParse({ ...result, byDomain: [] }).success).toBe(true);
    expect(ExamResultSchema.safeParse({ ...result, correct: 30 }).success).toBe(true);
    expect(ExamResultSchema.safeParse({ ...result, percent: 10, passed: true }).success).toBe(true);
    expect(ExamResultSchema.safeParse({ ...result, byDomain: [{ ...result.byDomain[0], correct: 99 }] }).success).toBe(true);
  });
});
