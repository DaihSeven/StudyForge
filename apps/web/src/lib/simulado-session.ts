/**
 * TEMPORÁRIO (Fatia 1): regras de sessão dos modos estudo e prova (REGRAS_DO_PRODUTO, seção 9).
 * É regra de negócio fora de `domain`, aprovada como exceção à regra 1 do CLAUDE.md. Função pura,
 * sem React: sai na Fatia 3, movida como está para `quiz/domain`.
 */
import type { SimuladoAnswers, SimuladoMode, SimuladoQuestion } from './simulado-types';

export type SessionPhase = 'MODE' | 'ANSWERING' | 'RESULT';

export interface SessionConfig {
  readonly questions: readonly SimuladoQuestion[];
  readonly durationMinutes: number;
}

export interface SessionState {
  readonly phase: SessionPhase;
  readonly mode: SimuladoMode | null;
  readonly currentIndex: number;
  readonly answers: SimuladoAnswers;
  /** Estudo: ids das questões já respondidas, com feedback dado e resposta travada. */
  readonly confirmed: readonly string[];
  /** Só na prova. */
  readonly secondsLeft: number | null;
  readonly finishedBy: 'USER' | 'TIMEOUT' | null;
}

export type SessionAction =
  | { readonly type: 'start'; readonly mode: SimuladoMode }
  | { readonly type: 'select'; readonly questionId: string; readonly letter: string }
  | { readonly type: 'confirm'; readonly questionId: string }
  | { readonly type: 'next' }
  | { readonly type: 'previous' }
  | { readonly type: 'goTo'; readonly index: number }
  | { readonly type: 'finish' }
  | { readonly type: 'tick' }
  | { readonly type: 'restart' };

export const initialSession: SessionState = {
  phase: 'MODE',
  mode: null,
  currentIndex: 0,
  answers: {},
  confirmed: [],
  secondsLeft: null,
  finishedBy: null,
};

export function isQuestionLocked(state: SessionState, questionId: string): boolean {
  return state.mode === 'STUDY' && state.confirmed.includes(questionId);
}

export function unansweredCount(state: SessionState, config: SessionConfig): number {
  return config.questions.filter((question) => (state.answers[question.id]?.length ?? 0) === 0).length;
}

function finish(state: SessionState, finishedBy: 'USER' | 'TIMEOUT'): SessionState {
  return { ...state, phase: 'RESULT', finishedBy };
}

/** Devolve o MESMO objeto quando a ação não muda nada: quem chama pode comparar por referência. */
export function sessionReducer(state: SessionState, action: SessionAction, config: SessionConfig): SessionState {
  if (action.type === 'restart') {
    return state.phase === 'RESULT' ? initialSession : state;
  }
  if (action.type === 'start') {
    if (state.phase !== 'MODE') {
      return state;
    }
    return { ...initialSession, phase: 'ANSWERING', mode: action.mode, secondsLeft: action.mode === 'EXAM' ? config.durationMinutes * 60 : null };
  }
  if (state.phase !== 'ANSWERING') {
    return state;
  }

  const isStudy = state.mode === 'STUDY';
  const current = config.questions[state.currentIndex];
  const isLast = state.currentIndex === config.questions.length - 1;

  switch (action.type) {
    case 'select': {
      const question = config.questions.find((candidate) => candidate.id === action.questionId);
      if (!question || !question.alternatives.some((alternative) => alternative.letter === action.letter)) {
        return state;
      }
      if (isQuestionLocked(state, question.id) || (isStudy && question.id !== current.id)) {
        return state;
      }
      const marked = state.answers[question.id] ?? [];
      let next: readonly string[];
      if (question.selectCount === 1) {
        if (marked.length === 1 && marked[0] === action.letter) {
          return state;
        }
        next = [action.letter];
      } else if (marked.includes(action.letter)) {
        next = marked.filter((letter) => letter !== action.letter);
      } else if (marked.length >= question.selectCount) {
        return state;
      } else {
        next = [...marked, action.letter];
      }
      return { ...state, answers: { ...state.answers, [question.id]: next } };
    }
    case 'confirm': {
      const question = config.questions.find((candidate) => candidate.id === action.questionId);
      if (!isStudy || !question || question.id !== current.id || isQuestionLocked(state, question.id)) {
        return state;
      }
      if ((state.answers[question.id]?.length ?? 0) !== question.selectCount) {
        return state;
      }
      return { ...state, confirmed: [...state.confirmed, question.id] };
    }
    case 'next':
      if (isStudy) {
        if (!state.confirmed.includes(current.id)) {
          return state;
        }
        return isLast ? finish(state, 'USER') : { ...state, currentIndex: state.currentIndex + 1 };
      }
      return isLast ? state : { ...state, currentIndex: state.currentIndex + 1 };
    case 'previous':
      return isStudy || state.currentIndex === 0 ? state : { ...state, currentIndex: state.currentIndex - 1 };
    case 'goTo':
      if (isStudy || !Number.isInteger(action.index) || action.index < 0 || action.index >= config.questions.length || action.index === state.currentIndex) {
        return state;
      }
      return { ...state, currentIndex: action.index };
    case 'finish':
      return isStudy ? state : finish(state, 'USER');
    case 'tick': {
      if (isStudy || state.secondsLeft === null) {
        return state;
      }
      const secondsLeft = state.secondsLeft - 1;
      return secondsLeft <= 0 ? { ...finish(state, 'TIMEOUT'), secondsLeft: 0 } : { ...state, secondsLeft };
    }
  }
}
