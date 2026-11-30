import { fullExamQuestions, profileProps, questionProps } from '../testing/fixtures';
import { ExamProfile } from './exam-profile';
import { ExamQuestion } from './exam-question';
import { isAnswerCorrect, scoreAttempt, type ExamAnswers } from './exam-scoring';

const profile = ExamProfile.create(profileProps()).getOrThrow();
const questions = fullExamQuestions(profile);
const single = questions.find((q) => q.props.format.correct === 1) as ExamQuestion;
const multiple = questions.find((q) => q.props.format.correct === 2) as ExamQuestion;
const correctLetters = (q: ExamQuestion) => q.props.alternatives.filter((a) => a.isCorrect).map((a) => a.letter);
const wrongLetter = (q: ExamQuestion) => q.props.alternatives.find((a) => !a.isCorrect)?.letter as string;

/** Gabarito completo, opcionalmente só das primeiras `count` questões. */
const rightAnswers = (qs: readonly ExamQuestion[], count = qs.length): ExamAnswers =>
  Object.fromEntries(qs.slice(0, count).map((q) => [q.props.id, correctLetters(q)]));

/** Simulado mínimo: `total` questões 2/1 (A correta) num único domínio, com a nota de corte dada. */
function tiny(total: number, passingScorePercent: number) {
  const p = ExamProfile.create(
    profileProps({
      totalQuestions: total,
      examSizes: [total],
      domains: [{ id: 'x', name: 'X', description: 'd', weightPercent: 100 }],
      questionTypes: [{ alternatives: 2, correct: 1 }],
      passingScorePercent,
    }),
  ).getOrThrow();
  const qs = Array.from({ length: total }, (_, i) =>
    ExamQuestion.create(
      questionProps({
        id: `t${i}`,
        domainId: 'x',
        format: { alternatives: 2, correct: 1 },
        alternatives: [
          { letter: 'A', text: 'a', isCorrect: true },
          { letter: 'B', text: 'b', isCorrect: false },
        ],
      }),
      p,
    ).getOrThrow(),
  );
  return { profile: p, questions: qs, answersWith: (hits: number): ExamAnswers => Object.fromEntries(qs.map((q, i) => [q.props.id, [i < hits ? 'A' : 'B']])) };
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
  it('has the 25-question fixture with 20 single and 5 multiple questions', () => {
    expect(questions).toHaveLength(25);
    expect(questions.filter((q) => q.props.format.correct === 2)).toHaveLength(5);
  });

  it('scores a perfect attempt as 25 of 25, 100%, with every domain full', () => {
    const score = scoreAttempt(profile, questions, rightAnswers(questions));
    expect(score).toMatchObject({ correct: 25, total: 25, percent: 100, passed: true });
    expect(score.byDomain.map((d) => [d.correct, d.total, d.percent])).toEqual([[10, 10, 100], [7, 7, 100], [5, 5, 100], [3, 3, 100]]);
  });

  it('scores an attempt with every question blank as 0 of 25, 0%, not passed', () => {
    const score = scoreAttempt(profile, questions, {});
    expect(score).toMatchObject({ correct: 0, total: 25, percent: 0, passed: false });
    expect(score.byDomain.every((d) => d.correct === 0)).toBe(true);
  });

  it('splits the result by domain, in the order of the profile, with the domain names', () => {
    const score = scoreAttempt(profile, questions, rightAnswers(questions, 10));
    expect(score).toMatchObject({ correct: 10, total: 25, percent: 40 });
    expect(score.byDomain.map((d) => d.domainId)).toEqual(profile.props.domains.map((d) => d.id));
    expect(score.byDomain.map((d) => d.name)).toEqual(profile.props.domains.map((d) => d.name));
    expect(score.byDomain.map((d) => [d.correct, d.total])).toEqual([[10, 10], [0, 7], [0, 5], [0, 3]]);
  });

  it('adds up the domains to the attempt total', () => {
    const score = scoreAttempt(profile, questions, rightAnswers(questions, 14));
    expect(score.byDomain.reduce((sum, d) => sum + d.correct, 0)).toBe(score.correct);
    expect(score.byDomain.reduce((sum, d) => sum + d.total, 0)).toBe(score.total);
    expect(score.correct).toBeLessThanOrEqual(score.total);
  });

  it('counts a multiple-choice question with an excess mark as wrong inside the total', () => {
    const answers = { ...rightAnswers(questions), [multiple.props.id]: [...correctLetters(multiple), wrongLetter(multiple)] };
    expect(scoreAttempt(profile, questions, answers).correct).toBe(24);
  });

  it('ignores answers for questions that are not in the attempt', () => {
    expect(scoreAttempt(profile, questions, { zzz: ['A'] }).correct).toBe(0);
  });

  it('reports 0% and not passed when there are no questions', () => {
    expect(scoreAttempt(profile, [], {})).toMatchObject({ correct: 0, total: 0, percent: 0, passed: false });
  });
});

describe('scoreAttempt — aprovado ou reprovado com inteiros', () => {
  it('passes with 18 of 25 (72%) and fails with 17 of 25 (68%) against the 70% cut', () => {
    expect(scoreAttempt(profile, questions, rightAnswers(questions, 18)).passed).toBe(true);
    expect(scoreAttempt(profile, questions, rightAnswers(questions, 17)).passed).toBe(false);
  });
  it('passes exactly at the cut: 4 of 5 against 80%', () => {
    const t = tiny(5, 80);
    expect(scoreAttempt(t.profile, t.questions, t.answersWith(4))).toMatchObject({ correct: 4, total: 5, percent: 80, passed: true });
  });
  it('fails when the rounded percentage reaches the cut but the real value is below it: 2 of 3 against 67%', () => {
    const t = tiny(3, 67);
    const score = scoreAttempt(t.profile, t.questions, t.answersWith(2));
    expect(score.percent).toBe(67);
    expect(score.passed).toBe(false);
  });
  it('fails when 139 of 200 (69.5%, shown as 70%) is compared with a 70% cut', () => {
    const t = tiny(200, 70);
    const score = scoreAttempt(t.profile, t.questions, t.answersWith(139));
    expect(score.percent).toBe(70);
    expect(score.passed).toBe(false);
    expect(scoreAttempt(t.profile, t.questions, t.answersWith(140)).passed).toBe(true);
  });
});
