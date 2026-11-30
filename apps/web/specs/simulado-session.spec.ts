import fixtureJson from '../src/lib/fixtures/simulado-ficticio.json';
import {
  initialSession,
  isQuestionLocked,
  sessionReducer,
  unansweredCount,
  type SessionAction,
  type SessionConfig,
  type SessionState,
} from '../src/lib/simulado-session';
import type { SimuladoFixture, SimuladoQuestion } from '../src/lib/simulado-types';

const fixture = fixtureJson as SimuladoFixture;
const config: SessionConfig = { questions: fixture.questions, durationMinutes: fixture.durationMinutes };
const LAST = fixture.questions.length - 1;

const single = fixture.questions.find((q) => q.selectCount === 1) as SimuladoQuestion;
const multiple = fixture.questions.find((q) => q.selectCount === 2) as SimuladoQuestion;
const correctLetters = (q: SimuladoQuestion) => q.alternatives.filter((a) => a.isCorrect).map((a) => a.letter);
const wrongLetters = (q: SimuladoQuestion) => q.alternatives.filter((a) => !a.isCorrect).map((a) => a.letter);

const run = (state: SessionState, ...actions: SessionAction[]) => actions.reduce((acc, action) => sessionReducer(acc, action, config), state);
const select = (q: SimuladoQuestion, letter: string): SessionAction => ({ type: 'select', questionId: q.id, letter });
const startStudy = () => run(initialSession, { type: 'start', mode: 'STUDY' });
const startExam = () => run(initialSession, { type: 'start', mode: 'EXAM' });
/** Estudo posicionado na questão `index`, com todas as anteriores confirmadas. */
function studyAt(index: number): SessionState {
  let state = startStudy();
  for (let i = 0; i < index; i += 1) {
    const q = fixture.questions[i];
    state = run(state, ...correctLetters(q).map((letter) => select(q, letter)), { type: 'confirm', questionId: q.id }, { type: 'next' });
  }
  return state;
}

describe('sessão — início', () => {
  it('starts in the mode-choice phase, with nothing chosen', () => {
    expect(initialSession).toMatchObject({ phase: 'MODE', mode: null, currentIndex: 0, answers: {}, confirmed: [], secondsLeft: null, finishedBy: null });
  });

  it('starts the study mode on the first question, with no time limit', () => {
    expect(startStudy()).toMatchObject({ phase: 'ANSWERING', mode: 'STUDY', currentIndex: 0, secondsLeft: null });
  });

  it('starts the exam mode with the profile time in seconds', () => {
    expect(startExam()).toMatchObject({ phase: 'ANSWERING', mode: 'EXAM', currentIndex: 0, secondsLeft: fixture.durationMinutes * 60 });
  });

  it('ignores a second start while answering', () => {
    const answering = run(startStudy(), select(single, correctLetters(single)[0]));
    expect(run(answering, { type: 'start', mode: 'EXAM' })).toBe(answering);
  });
});

describe('sessão — marcar alternativas', () => {
  it('replaces the previous mark on a 1-correct question', () => {
    const [first, second] = single.alternatives.map((a) => a.letter);
    const state = run(startExam(), select(single, first), select(single, second));
    expect(state.answers[single.id]).toEqual([second]);
  });

  it('toggles marks on a 2-correct question', () => {
    const [a, b] = multiple.alternatives.map((alt) => alt.letter);
    const marked = run(startExam(), select(multiple, a), select(multiple, b));
    expect(marked.answers[multiple.id]).toEqual([a, b]);
    expect(run(marked, select(multiple, a)).answers[multiple.id]).toEqual([b]);
  });

  it('does not let the student mark more than selectCount: the third letter is ignored until one is unmarked', () => {
    const [a, b, c, d] = multiple.alternatives.map((alt) => alt.letter);
    const full = run(startExam(), select(multiple, a), select(multiple, b));
    expect(run(full, select(multiple, c))).toBe(full);
    expect(run(full, select(multiple, c)).answers[multiple.id]).toEqual([a, b]);
    const reopened = run(full, select(multiple, a), select(multiple, d));
    expect(reopened.answers[multiple.id]).toEqual([b, d]);
  });

  it('ignores an unknown question or an unknown letter', () => {
    const state = startExam();
    expect(run(state, { type: 'select', questionId: 'nope', letter: 'A' })).toBe(state);
    expect(run(state, select(single, 'Z'))).toBe(state);
  });

  it('ignores marks before the mode is chosen', () => {
    expect(run(initialSession, select(single, 'A'))).toBe(initialSession);
  });
});

describe('sessão — modo estudo', () => {
  it('gives no confirmation just by marking an alternative', () => {
    const state = run(startStudy(), select(fixture.questions[0], 'A'));
    expect(state.confirmed).toEqual([]);
    expect(isQuestionLocked(state, fixture.questions[0].id)).toBe(false);
  });

  it('confirms a complete answer and locks the question', () => {
    const q = fixture.questions[0];
    const state = run(startStudy(), select(q, correctLetters(q)[0]), { type: 'confirm', questionId: q.id });
    expect(state.confirmed).toEqual([q.id]);
    expect(isQuestionLocked(state, q.id)).toBe(true);
  });

  it('refuses to confirm without a selection', () => {
    const state = startStudy();
    expect(run(state, { type: 'confirm', questionId: fixture.questions[0].id })).toBe(state);
  });

  it('refuses to confirm a 2-correct question with only one mark', () => {
    const state = run(studyAtIndexOf(multiple), select(multiple, 'A'));
    expect(run(state, { type: 'confirm', questionId: multiple.id })).toBe(state);
  });

  it('locks the answer after the feedback: marking, unmarking and confirming again change nothing', () => {
    const q = fixture.questions[0];
    const locked = run(startStudy(), select(q, wrongLetters(q)[0]), { type: 'confirm', questionId: q.id });
    expect(run(locked, select(q, correctLetters(q)[0]))).toBe(locked);
    expect(run(locked, select(q, wrongLetters(q)[0]))).toBe(locked);
    expect(run(locked, { type: 'confirm', questionId: q.id })).toBe(locked);
    expect(locked.answers[q.id]).toEqual([wrongLetters(q)[0]]);
  });

  it('only accepts marks and confirmation for the current question', () => {
    const state = startStudy();
    const other = fixture.questions[1];
    expect(run(state, select(other, correctLetters(other)[0]))).toBe(state);
    const withOtherAnswer = { ...state, answers: { [other.id]: correctLetters(other) } };
    expect(run(withOtherAnswer, { type: 'confirm', questionId: other.id })).toBe(withOtherAnswer);
  });

  it('only goes to the next question after the current one is confirmed', () => {
    const q = fixture.questions[0];
    const state = run(startStudy(), select(q, correctLetters(q)[0]));
    expect(run(state, { type: 'next' })).toBe(state);
    expect(run(state, { type: 'confirm', questionId: q.id }, { type: 'next' }).currentIndex).toBe(1);
  });

  it('goes to the result after confirming the last question, finished by the user', () => {
    const q = fixture.questions[LAST];
    const state = run(studyAt(LAST), ...correctLetters(q).map((letter) => select(q, letter)), { type: 'confirm', questionId: q.id }, { type: 'next' });
    expect(state).toMatchObject({ phase: 'RESULT', finishedBy: 'USER' });
    expect(Object.keys(state.answers)).toHaveLength(25);
  });

  it('does not allow going back, jumping, finishing early or counting time', () => {
    const state = studyAt(3);
    expect(run(state, { type: 'previous' })).toBe(state);
    expect(run(state, { type: 'goTo', index: 0 })).toBe(state);
    expect(run(state, { type: 'finish' })).toBe(state);
    expect(run(state, { type: 'tick' })).toBe(state);
  });
});

/** Estudo posicionado na questão `question`, as anteriores confirmadas. */
function studyAtIndexOf(question: SimuladoQuestion): SessionState {
  return studyAt(fixture.questions.indexOf(question));
}

describe('sessão — modo prova', () => {
  it('lets the student change an answer until the end, with no feedback', () => {
    const [a, b] = single.alternatives.map((alt) => alt.letter);
    const state = run(startExam(), select(single, a), select(single, b));
    expect(state.answers[single.id]).toEqual([b]);
    expect(state.confirmed).toEqual([]);
    expect(isQuestionLocked(state, single.id)).toBe(false);
  });

  it('ignores the study confirmation', () => {
    const state = run(startExam(), select(single, 'A'));
    expect(run(state, { type: 'confirm', questionId: single.id })).toBe(state);
  });

  it('navigates freely: next, previous and jumping to any question', () => {
    const state = startExam();
    expect(run(state, { type: 'next' }).currentIndex).toBe(1);
    expect(run(state, { type: 'next' }, { type: 'previous' }).currentIndex).toBe(0);
    expect(run(state, { type: 'goTo', index: LAST }).currentIndex).toBe(LAST);
  });

  it('keeps the position at the edges and ignores an out-of-range jump', () => {
    const state = startExam();
    expect(run(state, { type: 'previous' })).toBe(state);
    expect(run(state, { type: 'goTo', index: -1 })).toBe(state);
    expect(run(state, { type: 'goTo', index: 25 })).toBe(state);
    const atEnd = run(state, { type: 'goTo', index: LAST });
    expect(run(atEnd, { type: 'next' })).toBe(atEnd);
  });

  it('counts down the time, one second per tick', () => {
    expect(run(startExam(), { type: 'tick' }, { type: 'tick' }).secondsLeft).toBe(fixture.durationMinutes * 60 - 2);
  });

  it('finishes by the user keeping the blank questions blank', () => {
    const state = run(startExam(), select(single, correctLetters(single)[0]), { type: 'finish' });
    expect(state).toMatchObject({ phase: 'RESULT', finishedBy: 'USER' });
    expect(Object.keys(state.answers)).toEqual([single.id]);
  });

  it('sends the exam automatically when the time runs out, keeping the answers', () => {
    let state = run(startExam(), select(single, correctLetters(single)[0]));
    state = { ...state, secondsLeft: 1 };
    const sent = run(state, { type: 'tick' });
    expect(sent).toMatchObject({ phase: 'RESULT', finishedBy: 'TIMEOUT', secondsLeft: 0 });
    expect(sent.answers[single.id]).toEqual(correctLetters(single));
  });
});

describe('sessão — tentativa finalizada não muda', () => {
  const finishedStates: [string, SessionState][] = [
    ['by the user in exam mode', run(startExam(), select(single, 'A'), { type: 'finish' })],
    ['by timeout in exam mode', run({ ...startExam(), secondsLeft: 1 }, { type: 'tick' })],
    ['in study mode', run(studyAt(LAST), ...correctLetters(fixture.questions[LAST]).map((l) => select(fixture.questions[LAST], l)), { type: 'confirm', questionId: fixture.questions[LAST].id }, { type: 'next' })],
  ];

  it.each(finishedStates)('ignores every action after finishing %s', (_label, finished) => {
    expect(finished.phase).toBe('RESULT');
    const actions: SessionAction[] = [
      select(single, 'B'),
      { type: 'confirm', questionId: single.id },
      { type: 'next' },
      { type: 'previous' },
      { type: 'goTo', index: 0 },
      { type: 'finish' },
      { type: 'tick' },
      { type: 'start', mode: 'STUDY' },
    ];
    for (const action of actions) {
      expect(run(finished, action)).toBe(finished);
    }
  });
});

describe('sessão — refazer e resumo', () => {
  it('restarts from the result back to the mode choice, clearing answers, with the same questions', () => {
    const finished = run(startExam(), select(single, 'A'), { type: 'finish' });
    const again = run(finished, { type: 'restart' });
    expect(again).toEqual(initialSession);
    expect(config.questions).toBe(fixture.questions);
  });

  it('ignores restart while answering', () => {
    const state = startExam();
    expect(run(state, { type: 'restart' })).toBe(state);
  });

  it('counts the blank questions', () => {
    expect(unansweredCount(startExam(), config)).toBe(25);
    const state = run(startExam(), select(single, 'A'), select(multiple, 'A'));
    expect(unansweredCount(state, config)).toBe(23);
  });
});
