import type { ExamProfile } from './exam-profile';
import type { ExamQuestion } from './exam-question';

/** Letras marcadas por id de questão. Questão ausente = em branco. */
export type ExamAnswers = Readonly<Record<string, readonly string[]>>;

export interface DomainScore {
  readonly domainId: string;
  readonly name: string;
  readonly correct: number;
  readonly total: number;
  /** Arredondado, só para exibir. */
  readonly percent: number;
}

export interface ExamScore {
  readonly correct: number;
  readonly total: number;
  /** Arredondado, só para exibir. A aprovação nunca usa este valor. */
  readonly percent: number;
  readonly passed: boolean;
  readonly byDomain: readonly DomainScore[];
}

/** Percentual arredondado para exibição. Nunca use para decidir aprovação. */
function displayPercent(correct: number, total: number): number {
  return total === 0 ? 0 : Math.round((correct * 100) / total);
}

/**
 * Tudo ou nada (REGRAS_DO_PRODUTO, seção 10): só conta se o aluno marcou exatamente as alternativas corretas.
 * Falta, excesso, letra repetida ou letra inexistente são erro. Não há nota parcial.
 */
export function isAnswerCorrect(question: ExamQuestion, selected: readonly string[]): boolean {
  const correct = new Set(question.props.alternatives.filter((alternative) => alternative.isCorrect).map((alternative) => alternative.letter));
  if (selected.length !== correct.size) {
    return false;
  }
  const marked = new Set(selected);
  return marked.size === correct.size && [...marked].every((letter) => correct.has(letter));
}

export function scoreAttempt(profile: ExamProfile, questions: readonly ExamQuestion[], answers: ExamAnswers): ExamScore {
  const hitsByDomain = new Map<string, { correct: number; total: number }>();
  let correct = 0;

  for (const question of questions) {
    const entry = hitsByDomain.get(question.props.domainId) ?? { correct: 0, total: 0 };
    entry.total += 1;
    if (isAnswerCorrect(question, answers[question.props.id] ?? [])) {
      entry.correct += 1;
      correct += 1;
    }
    hitsByDomain.set(question.props.domainId, entry);
  }

  const total = questions.length;
  return {
    correct,
    total,
    percent: displayPercent(correct, total),
    // Inteiros: acertos / total >= corte / 100, sem passar pelo percentual arredondado.
    passed: total > 0 && correct * 100 >= profile.props.passingScorePercent * total,
    byDomain: profile.props.domains.map((domain) => {
      const entry = hitsByDomain.get(domain.id) ?? { correct: 0, total: 0 };
      return { domainId: domain.id, name: domain.name, correct: entry.correct, total: entry.total, percent: displayPercent(entry.correct, entry.total) };
    }),
  };
}
