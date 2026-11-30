import { ExamResultSchema, type ExamAnswers, type ExamQuestion } from '@studyforge/shared/contracts';
import { simuladoFixture } from '../src/lib/simulado-fixture';
import { isAnswerCorrect, scoreAttempt, type ScoringInput } from '../src/lib/simulado-scoring';

const fixture = simuladoFixture;
const { profile } = fixture;
/** Entrada da pontuação: as questões do simulado e o que o perfil dá (domínios e nota de corte). */
const input: ScoringInput = { questions: fixture.questions, domains: profile.domains, passingScorePercent: profile.passingScorePercent };
const single = fixture.questions.find((q) => q.type.correct === 1) as ExamQuestion;
const multiple = fixture.questions.find((q) => q.type.correct === 2) as ExamQuestion;
const correctLetters = (q: ExamQuestion) => q.alternatives.filter((a) => a.isCorrect).map((a) => a.letter);
const wrongLetter = (q: ExamQuestion) => q.alternatives.find((a) => !a.isCorrect)?.letter as string;

/** Gabarito completo de um conjunto de questões, opcionalmente só das primeiras `count`. */
function rightAnswers(questions: readonly ExamQuestion[], count = questions.length): ExamAnswers {
  return Object.fromEntries(questions.slice(0, count).map((q) => [q.id, correctLetters(q)]));
}

/** Perfil mínimo: `total` questões de 1 correta (A) num único domínio. */
function tinyProfile(total: number, passingScorePercent: number): ScoringInput & { answersWith: (hits: number) => ExamAnswers } {
  const questions: ExamQuestion[] = Array.from({ length: total }, (_, index) => ({
    id: `t${index}`,
    domainId: 'x',
    certificationCode: 'T',
    type: { alternatives: 2, correct: 1 },
    statement: 's',
    alternatives: [
      { letter: 'A', text: 'a', isCorrect: true },
      { letter: 'B', text: 'b', isCorrect: false },
    ],
    explanation: 'e',
  }));
  return {
    questions,
    domains: [{ id: 'x', name: 'X', weightPercent: 100 }],
    passingScorePercent,
    answersWith: (hits) => Object.fromEntries(questions.map((q, index) => [q.id, [index < hits ? 'A' : 'B']])),
  };
}

describe('isAnswerCorrect — tudo ou nada', () => {
  it('accepts the single correct alternative of a 1-correct question', () => {
    expect(isAnswerCorrect(single, correctLetters(single))).toBe(true);
  });

  it('rejects a wrong alternative on a 1-correct question', () => {
    expect(isAnswerCorrect(single, [wrongLetter(single)])).toBe(false);
  });

  it('rejects a blank answer', () => {
    expect(isAnswerCorrect(single, [])).toBe(false);
    expect(isAnswerCorrect(multiple, [])).toBe(false);
  });

  it('accepts a 2-correct question only when both correct alternatives are marked, in any order', () => {
    const [first, second] = correctLetters(multiple);
    expect(isAnswerCorrect(multiple, [first, second])).toBe(true);
    expect(isAnswerCorrect(multiple, [second, first])).toBe(true);
  });

  it('gives no partial credit: only one of the two correct alternatives is an error', () => {
    expect(isAnswerCorrect(multiple, [correctLetters(multiple)[0]])).toBe(false);
  });

  it('keeps an excess mark as an error: both correct plus one wrong', () => {
    expect(isAnswerCorrect(multiple, [...correctLetters(multiple), wrongLetter(multiple)])).toBe(false);
  });

  it('rejects one correct plus one wrong alternative', () => {
    expect(isAnswerCorrect(multiple, [correctLetters(multiple)[0], wrongLetter(multiple)])).toBe(false);
  });

  it('does not count a repeated letter twice', () => {
    expect(isAnswerCorrect(multiple, [correctLetters(multiple)[0], correctLetters(multiple)[0]])).toBe(false);
  });

  it('rejects a letter that does not exist in the question', () => {
    expect(isAnswerCorrect(single, ['Z'])).toBe(false);
  });
});

describe('scoreAttempt — total, percentual e por domínio', () => {
  it('scores a perfect attempt as 25 of 25, 100%, with every domain full', () => {
    const score = scoreAttempt(input, rightAnswers(fixture.questions));
    expect(score).toMatchObject({ correct: 25, total: 25, percent: 100, passed: true });
    expect(score.byDomain.map((d) => [d.correct, d.total, d.percent])).toEqual([
      [10, 10, 100],
      [7, 7, 100],
      [5, 5, 100],
      [3, 3, 100],
    ]);
  });

  it('scores an attempt with every question blank as 0 of 25, 0%, not passed', () => {
    const score = scoreAttempt(input, {});
    expect(score).toMatchObject({ correct: 0, total: 25, percent: 0, passed: false });
    expect(score.byDomain.every((d) => d.correct === 0)).toBe(true);
  });

  it('splits the result by domain, in the order of the profile, with the domain names', () => {
    const score = scoreAttempt(input, rightAnswers(fixture.questions, 10));
    expect(score).toMatchObject({ correct: 10, total: 25, percent: 40 });
    expect(score.byDomain.map((d) => d.domainId)).toEqual(profile.domains.map((d) => d.id));
    expect(score.byDomain.map((d) => d.name)).toEqual(profile.domains.map((d) => d.name));
    expect(score.byDomain.map((d) => [d.correct, d.total])).toEqual([
      [10, 10],
      [0, 7],
      [0, 5],
      [0, 3],
    ]);
  });

  it('adds up the domains to the attempt total', () => {
    const score = scoreAttempt(input, rightAnswers(fixture.questions, 14));
    expect(score.byDomain.reduce((sum, d) => sum + d.correct, 0)).toBe(score.correct);
    expect(score.byDomain.reduce((sum, d) => sum + d.total, 0)).toBe(score.total);
  });

  it('counts a multiple-choice question with an excess mark as wrong inside the total', () => {
    const answers = { ...rightAnswers(fixture.questions), [multiple.id]: [...correctLetters(multiple), wrongLetter(multiple)] };
    expect(scoreAttempt(input, answers).correct).toBe(24);
  });

  it('ignores answers for questions that are not in the attempt', () => {
    expect(scoreAttempt(input, { zzz: ['A'] }).correct).toBe(0);
  });

  it('reports 0% and not passed when there are no questions', () => {
    expect(scoreAttempt({ questions: [], domains: [], passingScorePercent: 70 }, {})).toMatchObject({ correct: 0, total: 0, percent: 0, passed: false });
  });
});

describe('scoreAttempt — aprovado ou reprovado com inteiros', () => {
  it('passes with 18 of 25 (72%) and fails with 17 of 25 (68%) against the 70% cut', () => {
    expect(scoreAttempt(input, rightAnswers(fixture.questions, 18)).passed).toBe(true);
    expect(scoreAttempt(input, rightAnswers(fixture.questions, 17)).passed).toBe(false);
  });

  it('passes exactly at the cut: 4 of 5 against 80%', () => {
    const profile = tinyProfile(5, 80);
    const score = scoreAttempt(profile, profile.answersWith(4));
    expect(score).toMatchObject({ correct: 4, total: 5, percent: 80, passed: true });
  });

  it('fails when the rounded percentage reaches the cut but the real value is below it: 2 of 3 against 67%', () => {
    const profile = tinyProfile(3, 67);
    const score = scoreAttempt(profile, profile.answersWith(2));
    expect(score.percent).toBe(67);
    expect(score.passed).toBe(false);
  });

  it('fails when 139 of 200 (69.5%, shown as 70%) is compared with a 70% cut', () => {
    const profile = tinyProfile(200, 70);
    const score = scoreAttempt(profile, profile.answersWith(139));
    expect(score.percent).toBe(70);
    expect(score.passed).toBe(false);
    expect(scoreAttempt(profile, profile.answersWith(140)).passed).toBe(true);
  });
});

describe('scoreAttempt — o resultado respeita o contrato ExamResultSchema', () => {
  it('produces a valid ExamResult for a perfect, a partial and a blank attempt', () => {
    for (const answers of [rightAnswers(fixture.questions), rightAnswers(fixture.questions, 10), {}]) {
      expect(ExamResultSchema.safeParse(scoreAttempt(input, answers)).success).toBe(true);
    }
  });

  it('produces a valid ExamResult when there are no questions', () => {
    expect(ExamResultSchema.safeParse(scoreAttempt({ questions: [], domains: [], passingScorePercent: 70 }, {})).success).toBe(true);
  });

  it('produces a valid ExamResult in the rounding edge cases', () => {
    const tiny = tinyProfile(200, 70);
    expect(ExamResultSchema.safeParse(scoreAttempt(tiny, tiny.answersWith(139))).success).toBe(true);
  });
});
