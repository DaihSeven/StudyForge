import { ExamAlternativeSchema, ExamQuestionSchema } from './exam-question.schema';

const alternatives = (letters: string, correct: string[]) =>
  letters.split('').map((letter) => ({ letter, text: `Alternativa ${letter}`, isCorrect: correct.includes(letter) }));

/** Questões FICTÍCIAS, só para exercitar o schema. */
const base = {
  id: 'q01',
  certificationCode: 'EXEMPLO-FD',
  domainId: 'd1',
  statement: 'Qual é a função de um navegador?',
  explanation: 'O navegador exibe páginas da web.',
};
const single = { ...base, type: { alternatives: 4, correct: 1 }, alternatives: alternatives('ABCD', ['B']) };
const multiple = { ...base, id: 'q02', type: { alternatives: 5, correct: 2 }, alternatives: alternatives('ABCDE', ['A', 'C']) };
const threeAlternatives = { ...base, id: 'q03', type: { alternatives: 3, correct: 1 }, alternatives: alternatives('ABC', ['A']) };

const issuesAt = (result: { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } }, key: string) =>
  result.error?.issues.filter((issue) => issue.path[0] === key) ?? [];

describe('ExamQuestionSchema — estrutura', () => {
  it.each([
    ['4 alternatives, 1 correct', single],
    ['5 alternatives, 2 correct', multiple],
    ['3 alternatives, 1 correct (no fixed format)', threeAlternatives],
  ])('accepts a question with %s and returns it unchanged', (_label, question) => {
    expect(ExamQuestionSchema.parse(question)).toEqual(question);
  });

  it.each(Object.keys(single) as (keyof typeof single)[])('rejects a question without %s, pointing at the field', (key) => {
    const { [key]: _removed, ...rest } = single;
    const result = ExamQuestionSchema.safeParse(rest);
    expect(result.success).toBe(false);
    expect(issuesAt(result, key).length).toBeGreaterThan(0);
  });

  it.each(['id', 'certificationCode', 'domainId', 'statement'] as const)('rejects a blank %s', (key) => {
    expect(ExamQuestionSchema.safeParse({ ...single, [key]: '' }).success).toBe(false);
    expect(ExamQuestionSchema.safeParse({ ...single, [key]: '   ' }).success).toBe(false);
  });

  it('rejects an empty list of alternatives', () => {
    expect(ExamQuestionSchema.safeParse({ ...single, alternatives: [] }).success).toBe(false);
  });

  it('requires a valid type from the profile format: positive integers for alternatives and correct', () => {
    expect(ExamQuestionSchema.safeParse({ ...single, type: { alternatives: 0, correct: 1 } }).success).toBe(false);
    expect(ExamQuestionSchema.safeParse({ ...single, type: { alternatives: 4 } }).success).toBe(false);
    expect(ExamQuestionSchema.safeParse({ ...single, type: 'SINGLE_CHOICE' }).success).toBe(false);
  });

  it('does not carry the old selectCount field: it is ignored, not kept', () => {
    expect(ExamQuestionSchema.parse({ ...single, selectCount: 1 })).toEqual(single);
  });
});

describe('ExamQuestionSchema — explicação obrigatória (REGRAS 6)', () => {
  it('rejects a missing explanation with a clear message', () => {
    const { explanation: _removed, ...rest } = single;
    const result = ExamQuestionSchema.safeParse(rest);
    expect(result.success).toBe(false);
    expect(issuesAt(result, 'explanation').map((issue) => issue.message)).toEqual(['Explanation is required.']);
  });

  it.each(['', ' ', '   \n\t '])('rejects an explanation that is blank (%p) with a clear message', (explanation) => {
    const result = ExamQuestionSchema.safeParse({ ...single, explanation });
    expect(result.success).toBe(false);
    expect(issuesAt(result, 'explanation').map((issue) => issue.message)).toEqual(['Explanation cannot be blank.']);
  });

  it('rejects an explanation that is not text', () => {
    expect(ExamQuestionSchema.safeParse({ ...single, explanation: 42 }).success).toBe(false);
    expect(ExamQuestionSchema.safeParse({ ...single, explanation: null }).success).toBe(false);
  });
});

describe('ExamAlternativeSchema', () => {
  const alternative = { letter: 'A', text: 'Texto', isCorrect: true };

  it('accepts a letter from A to Z', () => {
    for (const letter of ['A', 'E', 'Z']) {
      expect(ExamAlternativeSchema.safeParse({ ...alternative, letter }).success).toBe(true);
    }
  });

  it.each(['a', 'AB', '', '1', ' A'])('rejects the letter %p', (letter) => {
    expect(ExamAlternativeSchema.safeParse({ ...alternative, letter }).success).toBe(false);
  });

  it.each(['', '   '])('rejects a blank text (%p)', (text) => {
    expect(ExamAlternativeSchema.safeParse({ ...alternative, text }).success).toBe(false);
  });

  it('requires isCorrect to be a boolean', () => {
    expect(ExamAlternativeSchema.safeParse({ ...alternative, isCorrect: 'true' }).success).toBe(false);
    expect(ExamAlternativeSchema.safeParse({ letter: 'A', text: 'Texto' }).success).toBe(false);
  });
});

describe('ExamQuestionSchema — o que NÃO é do contrato (regras de domínio, vão para quiz/domain)', () => {
  it('does not check that the number of correct alternatives matches type.correct', () => {
    expect(ExamQuestionSchema.safeParse({ ...single, alternatives: alternatives('ABCD', ['A', 'B', 'C']) }).success).toBe(true);
    expect(ExamQuestionSchema.safeParse({ ...single, alternatives: alternatives('ABCD', []) }).success).toBe(true);
  });

  it('does not check that the number of alternatives matches type.alternatives', () => {
    expect(ExamQuestionSchema.safeParse({ ...single, alternatives: alternatives('ABC', ['A']) }).success).toBe(true);
  });

  it('does not check that the domain or the certification exist in a profile', () => {
    expect(ExamQuestionSchema.safeParse({ ...single, domainId: 'nao-existe', certificationCode: 'OUTRA' }).success).toBe(true);
  });

  it('does not check letter order or duplicated letters', () => {
    expect(ExamQuestionSchema.safeParse({ ...single, alternatives: alternatives('ACBD', ['B']) }).success).toBe(true);
    expect(ExamQuestionSchema.safeParse({ ...single, alternatives: alternatives('AABB', ['A']) }).success).toBe(true);
  });
});
