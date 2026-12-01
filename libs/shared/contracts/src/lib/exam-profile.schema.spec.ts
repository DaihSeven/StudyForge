import { ExamDomainSchema, ExamProfileSchema, ExamQuestionTypeSchema } from './exam-profile.schema';

/** Perfil FICTÍCIO, só para exercitar o schema. */
const validProfile = {
  certification: { provider: 'Exemplo', name: 'Fundamentos Digitais (fictícia)', code: 'EXEMPLO-FD' },
  guideVersion: 'ficticia-1',
  totalQuestions: 25,
  examSizes: [25],
  domains: [
    { id: 'd1', name: 'Conceitos', description: 'Conceitos básicos.', weightPercent: 60 },
    { id: 'd2', name: 'Segurança', description: 'Cuidados com contas.', weightPercent: 40 },
  ],
  questionTypes: [
    { alternatives: 4, correct: 1 },
    { alternatives: 5, correct: 2 },
  ],
  durationMinutes: 30,
  passingScorePercent: 70,
};

const without = <T extends object>(source: T, key: keyof T) => {
  const { [key]: _removed, ...rest } = source;
  return rest;
};

describe('ExamProfileSchema — estrutura', () => {
  it('accepts a complete profile and returns it unchanged', () => {
    expect(ExamProfileSchema.parse(validProfile)).toEqual(validProfile);
  });

  it('keeps the optional official passing score (free text) when it is given', () => {
    const withScore = { ...validProfile, officialPassingScore: '700 de 1.000' };
    expect(ExamProfileSchema.parse(withScore)).toEqual(withScore);
  });

  it('rejects a blank or non-text official passing score', () => {
    expect(ExamProfileSchema.safeParse({ ...validProfile, officialPassingScore: '  ' }).success).toBe(false);
    expect(ExamProfileSchema.safeParse({ ...validProfile, officialPassingScore: 700 }).success).toBe(false);
  });

  it.each(Object.keys(validProfile) as (keyof typeof validProfile)[])('rejects a profile without %s, pointing at the field', (key) => {
    const result = ExamProfileSchema.safeParse(without(validProfile, key));
    expect(result.success).toBe(false);
    expect(!result.success && result.error.issues.some((issue) => issue.path[0] === key)).toBe(true);
  });

  it.each(['provider', 'name', 'code'] as const)('rejects a certification without %s', (key) => {
    const certification = without(validProfile.certification, key);
    expect(ExamProfileSchema.safeParse({ ...validProfile, certification }).success).toBe(false);
  });

  it.each([
    ['totalQuestions', 0],
    ['totalQuestions', 2.5],
    ['totalQuestions', '25'],
    ['durationMinutes', 0],
    ['durationMinutes', -30],
    ['durationMinutes', 1.5],
    ['durationMinutes', '30'],
    ['passingScorePercent', 70.5],
    ['passingScorePercent', '70'],
  ])('rejects %s = %p', (key, value) => {
    expect(ExamProfileSchema.safeParse({ ...validProfile, [key]: value }).success).toBe(false);
  });

  it.each([
    ['empty examSizes', { examSizes: [] }],
    ['examSizes with zero', { examSizes: [0] }],
    ['examSizes with a fraction', { examSizes: [25.5] }],
    ['empty domains', { domains: [] }],
    ['empty questionTypes', { questionTypes: [] }],
  ])('rejects %s', (_label, patch) => {
    expect(ExamProfileSchema.safeParse({ ...validProfile, ...patch }).success).toBe(false);
  });

  it.each(['', '   '])('rejects a blank certification code, guide version and domain texts (%p)', (blank) => {
    const domain = validProfile.domains[0];
    expect(ExamProfileSchema.safeParse({ ...validProfile, certification: { ...validProfile.certification, code: blank } }).success).toBe(false);
    expect(ExamProfileSchema.safeParse({ ...validProfile, guideVersion: blank }).success).toBe(false);
    for (const key of ['id', 'name', 'description'] as const) {
      expect(ExamProfileSchema.safeParse({ ...validProfile, domains: [{ ...domain, [key]: blank }] }).success).toBe(false);
    }
  });

  it('ignores unknown keys instead of rejecting them', () => {
    expect(ExamProfileSchema.parse({ ...validProfile, fictitious: true })).toEqual(validProfile);
  });
});

describe('ExamDomainSchema — weightPercent é um percentual de 0 a 100', () => {
  const domain = validProfile.domains[0];

  it.each([0, 1, 100])('accepts %p', (weightPercent) => {
    expect(ExamDomainSchema.safeParse({ ...domain, weightPercent }).success).toBe(true);
  });

  it.each([-1, 101, 12.5, '40'])('rejects %p', (weightPercent) => {
    expect(ExamDomainSchema.safeParse({ ...domain, weightPercent }).success).toBe(false);
  });
});

describe('ExamQuestionTypeSchema — formato configurável, sem 4/1 e 5/2 fixos', () => {
  it.each([
    [4, 1],
    [5, 2],
    [3, 1],
    [7, 3],
  ])('accepts %p alternatives with %p correct', (alternatives, correct) => {
    expect(ExamQuestionTypeSchema.safeParse({ alternatives, correct }).success).toBe(true);
  });

  it.each([
    [{ alternatives: 0, correct: 1 }],
    [{ alternatives: 4, correct: 0 }],
    [{ alternatives: 4.5, correct: 1 }],
    [{ alternatives: 4, correct: 1.5 }],
    [{ alternatives: '4', correct: 1 }],
    [{ alternatives: 4 }],
    [{ correct: 1 }],
  ])('rejects %p', (value) => {
    expect(ExamQuestionTypeSchema.safeParse(value).success).toBe(false);
  });
});

describe('ExamProfileSchema — o que NÃO é do contrato (regras de domínio, vão para quiz/domain)', () => {
  it('does not require the weights to add up to 100', () => {
    const domains = validProfile.domains.map((domain) => ({ ...domain, weightPercent: 45 }));
    expect(ExamProfileSchema.safeParse({ ...validProfile, domains }).success).toBe(true);
  });

  it('does not check that the exam sizes fit the real exam total', () => {
    expect(ExamProfileSchema.safeParse({ ...validProfile, examSizes: [100] }).success).toBe(true);
  });

  it('does not check the passing score range (1 to 100 is a domain rule)', () => {
    expect(ExamProfileSchema.safeParse({ ...validProfile, passingScorePercent: 150 }).success).toBe(true);
    expect(ExamProfileSchema.safeParse({ ...validProfile, passingScorePercent: 0 }).success).toBe(true);
  });

  it('does not check that a type has fewer correct alternatives than alternatives', () => {
    expect(ExamProfileSchema.safeParse({ ...validProfile, questionTypes: [{ alternatives: 2, correct: 5 }] }).success).toBe(true);
  });

  it('does not check duplicate domain ids or duplicate types', () => {
    const domains = [validProfile.domains[0], validProfile.domains[0]];
    const questionTypes = [validProfile.questionTypes[0], validProfile.questionTypes[0]];
    expect(ExamProfileSchema.safeParse({ ...validProfile, domains, questionTypes }).success).toBe(true);
  });
});
