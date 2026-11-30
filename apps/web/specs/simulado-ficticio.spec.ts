import fixtureJson from '../src/lib/fixtures/simulado-ficticio.json';
import type { SimuladoFixture } from '../src/lib/simulado-types';

const fixture = fixtureJson as SimuladoFixture;
const LETTERS = ['A', 'B', 'C', 'D', 'E'];

describe('fixture do simulado fictício', () => {
  it('is marked as fictitious, with a visible notice', () => {
    expect(fixture.fictitious).toBe(true);
    expect(fixture.notice).toContain('FICTÍCIO');
    expect(fixture.certification.provider).toBe('Exemplo');
  });

  it('has 25 questions with unique ids, matching the profile total', () => {
    expect(fixture.questions).toHaveLength(25);
    expect(fixture.totalQuestions).toBe(25);
    expect(new Set(fixture.questions.map((q) => q.id)).size).toBe(25);
  });

  it('declares the profile time and passing score as positive integers', () => {
    expect(Number.isInteger(fixture.durationMinutes) && fixture.durationMinutes > 0).toBe(true);
    expect(Number.isInteger(fixture.passingScorePercent) && fixture.passingScorePercent > 0).toBe(true);
    expect(fixture.passingScorePercent).toBeLessThanOrEqual(100);
  });

  it('declares the question types of the profile: 4 alternatives with 1 correct, and 5 with 2', () => {
    expect(fixture.questionTypes).toEqual([
      { alternatives: 4, correct: 1 },
      { alternatives: 5, correct: 2 },
    ]);
  });

  it('has domain weights that add up to exactly 100', () => {
    expect(fixture.domains.reduce((sum, d) => sum + d.weightPercent, 0)).toBe(100);
  });

  it('gives every domain exactly its quota of questions (weight x total / 100, no fractions)', () => {
    expect(fixture.domains).toHaveLength(4);
    for (const domain of fixture.domains) {
      const count = fixture.questions.filter((q) => q.domainId === domain.id).length;
      expect(count * 100).toBe(domain.weightPercent * fixture.totalQuestions);
    }
    expect(fixture.domains.map((d) => fixture.questions.filter((q) => q.domainId === d.id).length)).toEqual([10, 7, 5, 3]);
  });

  it('points every question to an existing domain', () => {
    const ids = new Set(fixture.domains.map((d) => d.id));
    for (const question of fixture.questions) {
      expect(ids.has(question.domainId)).toBe(true);
    }
  });

  it('has a non-empty explanation in every question', () => {
    for (const question of fixture.questions) {
      expect(question.explanation.trim()).not.toBe('');
    }
  });

  it('lists the alternatives in the original order, A to D or A to E', () => {
    for (const question of fixture.questions) {
      expect(question.alternatives.map((a) => a.letter)).toEqual(LETTERS.slice(0, question.alternatives.length));
    }
  });

  it('matches every question to a type of the profile (number of alternatives and selectCount)', () => {
    for (const question of fixture.questions) {
      const matches = fixture.questionTypes.some(
        (type) => type.alternatives === question.alternatives.length && type.correct === question.selectCount,
      );
      expect(matches).toBe(true);
    }
  });

  it('has as many correct alternatives as selectCount, and no empty texts', () => {
    for (const question of fixture.questions) {
      expect(question.alternatives.filter((a) => a.isCorrect)).toHaveLength(question.selectCount);
      expect(question.statement.trim()).not.toBe('');
      for (const alternative of question.alternatives) {
        expect(alternative.text.trim()).not.toBe('');
      }
    }
  });

  it('uses both formats: 20 questions with 1 correct and 5 with 2 correct', () => {
    expect(fixture.questions.filter((q) => q.selectCount === 1)).toHaveLength(20);
    expect(fixture.questions.filter((q) => q.selectCount === 2)).toHaveLength(5);
  });
});
