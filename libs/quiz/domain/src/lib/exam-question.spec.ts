import { profileProps, questionProps } from '../testing/fixtures';
import { ExamProfile } from './exam-profile';
import { ExamQuestion } from './exam-question';
import type { InvalidExamCode } from './invalid-exam.error';

const profile = ExamProfile.create(profileProps()).getOrThrow();
const letters = (n: number) => 'ABCDEFGH'.slice(0, n).split('');
const alternatives = (letterList: string[], correct: string[]) => letterList.map((letter) => ({ letter, text: `Alt ${letter}`, isCorrect: correct.includes(letter) }));

const rejects = (overrides: Parameters<typeof questionProps>[0], code: InvalidExamCode) => {
  const result = ExamQuestion.create(questionProps(overrides), profile);
  expect(result.isErr()).toBe(true);
  if (result.isErr()) {
    expect(result.error.code).toBe(code);
  }
};

describe('ExamQuestion', () => {
  it('accepts a 4/1 question and a 5/2 question of the profile', () => {
    expect(ExamQuestion.create(questionProps(), profile).isOk()).toBe(true);
    const multi = questionProps({ format: { alternatives: 5, correct: 2 }, alternatives: alternatives(letters(5), ['B', 'D']) });
    expect(ExamQuestion.create(multi, profile).isOk()).toBe(true);
  });

  it('rejects a domain that does not exist in the profile', () => {
    rejects({ domainId: 'D9' }, 'UNKNOWN_DOMAIN');
  });
  it('rejects a certification code from another exam', () => {
    rejects({ certificationCode: 'OUTRA-99' }, 'WRONG_CERTIFICATION');
  });
  it('rejects a format that the profile does not list', () => {
    rejects({ format: { alternatives: 6, correct: 3 }, alternatives: alternatives(letters(6), ['A', 'B', 'C']) }, 'FORMAT_NOT_IN_PROFILE');
  });
  it('accepts a format that only exists because the profile says so (3/1)', () => {
    const custom = ExamProfile.create(profileProps({ questionTypes: [{ alternatives: 3, correct: 1 }] })).getOrThrow();
    const q = questionProps({ format: { alternatives: 3, correct: 1 }, alternatives: alternatives(letters(3), ['C']) });
    expect(ExamQuestion.create(q, custom).isOk()).toBe(true);
  });

  it('rejects more or fewer alternatives than the format says', () => {
    rejects({ alternatives: alternatives(letters(5), ['A']) }, 'INVALID_ALTERNATIVE_COUNT');
    rejects({ alternatives: alternatives(letters(3), ['A']) }, 'INVALID_ALTERNATIVE_COUNT');
  });
  it('rejects more or fewer correct alternatives than the format says', () => {
    rejects({ alternatives: alternatives(letters(4), ['A', 'B']) }, 'INVALID_CORRECT_COUNT');
    rejects({ alternatives: alternatives(letters(4), []) }, 'INVALID_CORRECT_COUNT');
    rejects({ format: { alternatives: 5, correct: 2 }, alternatives: alternatives(letters(5), ['A']) }, 'INVALID_CORRECT_COUNT');
  });
  it('rejects letters out of order, repeated or skipping one', () => {
    rejects({ alternatives: alternatives(['B', 'A', 'C', 'D'], ['A']) }, 'INVALID_ALTERNATIVE_LETTERS');
    rejects({ alternatives: alternatives(['A', 'A', 'C', 'D'], ['A']) }, 'INVALID_ALTERNATIVE_LETTERS');
    rejects({ alternatives: alternatives(['A', 'B', 'D', 'E'], ['A']) }, 'INVALID_ALTERNATIVE_LETTERS');
  });
  it('rejects a blank statement and a blank alternative text', () => {
    rejects({ statement: '   ' }, 'EMPTY_STATEMENT');
    rejects({ alternatives: [{ letter: 'A', text: ' ', isCorrect: true }, ...alternatives(['B', 'C', 'D'], [])] }, 'EMPTY_ALTERNATIVE_TEXT');
  });
  it('requires an explanation: empty or only spaces is rejected', () => {
    rejects({ explanation: '' }, 'EXPLANATION_REQUIRED');
    rejects({ explanation: '   ' }, 'EXPLANATION_REQUIRED');
  });
  it('does not throw on invalid input', () => {
    expect(() => ExamQuestion.create(questionProps({ domainId: 'D9' }), profile)).not.toThrow();
  });
});
