import { type AttemptOutcome, type ExamAttempt } from '@studyforge/quiz/domain';
import type { AttemptProgress, ExamAttemptResult, ExamAttemptView } from '@studyforge/shared/contracts';

export function toProgress(attempt: ExamAttempt, nowMs: number): AttemptProgress {
  const { state } = attempt;
  return {
    status: attempt.isFinished ? 'FINISHED' : 'ANSWERING',
    answers: Object.fromEntries(Object.entries(state.answers).map(([id, letters]) => [id, [...letters]])),
    confirmed: [...state.confirmed],
    currentIndex: attempt.currentQuestionIndex,
    deadlineAt: state.deadlineAt,
    serverNow: nowMs,
  };
}

/** A questão que sai para o navegador NÃO leva `isCorrect` nem `explanation`: só enunciado, formato e alternativas com texto. */
export function toView(attempt: ExamAttempt, nowMs: number): ExamAttemptView {
  const { state } = attempt;
  return {
    attemptId: state.id.value,
    mode: state.mode,
    certification: { ...state.profile.props.certification },
    guideVersion: state.guideVersion,
    durationMinutes: state.durationMinutes,
    domains: state.profile.props.domains.map((domain) => ({ id: domain.id, name: domain.name })),
    questions: state.questions.map(({ props }) => ({
      id: props.id,
      domainId: props.domainId,
      format: { alternatives: props.format.alternatives, correct: props.format.correct },
      statement: props.statement,
      alternatives: props.alternatives.map((alternative) => ({ letter: alternative.letter, text: alternative.text })),
    })),
    progress: toProgress(attempt, nowMs),
  };
}

export function toResult(outcome: AttemptOutcome): ExamAttemptResult {
  return {
    mode: outcome.mode,
    finishedBy: outcome.finishedBy,
    correct: outcome.score.correct,
    total: outcome.score.total,
    percent: outcome.score.percent,
    passed: outcome.passed,
    passingScorePercent: outcome.passingScorePercent,
    officialPassingScore: outcome.officialPassingScore,
    certificationProvider: outcome.certificationProvider,
    byDomain: outcome.score.byDomain.map((domain) => ({ ...domain })),
    review: outcome.review ? outcome.review.map((item) => ({ ...item, correctLetters: [...item.correctLetters], selectedLetters: [...item.selectedLetters] })) : null,
  };
}
