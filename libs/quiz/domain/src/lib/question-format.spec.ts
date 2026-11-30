import { createQuestionFormat, sameFormat } from './question-format';

describe('QuestionFormat', () => {
  it('creates a valid format', () => {
    expect(createQuestionFormat({ alternatives: 4, correct: 1 }).getOrThrow()).toEqual({ alternatives: 4, correct: 1 });
  });
  it.each([
    [{ alternatives: 1, correct: 1 }],
    [{ alternatives: 4, correct: 0 }],
    [{ alternatives: 4, correct: 4 }],
    [{ alternatives: 27, correct: 1 }],
    [{ alternatives: 4.2, correct: 1 }],
  ])('rejects %j', (format) => {
    const result = createQuestionFormat(format);
    expect(result.isErr() && result.error.code).toBe('INVALID_QUESTION_FORMAT');
  });
  it('compares formats by value', () => {
    expect(sameFormat({ alternatives: 4, correct: 1 }, { alternatives: 4, correct: 1 })).toBe(true);
    expect(sameFormat({ alternatives: 4, correct: 1 }, { alternatives: 5, correct: 1 })).toBe(false);
    expect(sameFormat({ alternatives: 5, correct: 2 }, { alternatives: 5, correct: 1 })).toBe(false);
  });
});
