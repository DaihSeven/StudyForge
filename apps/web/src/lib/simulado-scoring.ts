/**
 * TEMPORÁRIO (Fatia 1): pontuação do simulado. É regra de negócio fora de `domain`, aprovada como
 * exceção à regra 1 do CLAUDE.md. Função pura, sem React: sai na Fatia 3, movida como está para `quiz/domain`.
 */
import type { SimuladoAnswers, SimuladoDomain, SimuladoQuestion } from './simulado-types';

export interface ScoringInput {
  readonly questions: readonly SimuladoQuestion[];
  readonly domains: readonly SimuladoDomain[];
  readonly passingScorePercent: number;
}

export interface DomainScore {
  readonly domainId: string;
  readonly name: string;
  readonly correct: number;
  readonly total: number;
  /** Arredondado, só para exibir. */
  readonly percent: number;
}

export interface AttemptScore {
  readonly correct: number;
  readonly total: number;
  /** Arredondado, só para exibir. Aprovação nunca usa este valor. */
  readonly percent: number;
  readonly passed: boolean;
  readonly byDomain: readonly DomainScore[];
}

/** Percentual arredondado para exibição. Nunca use para decidir aprovação. */
function displayPercent(correct: number, total: number): number {
  return total === 0 ? 0 : Math.round((correct * 100) / total);
}

/**
 * Tudo ou nada: só conta se o aluno marcou exatamente as alternativas corretas.
 * Falta, excesso, letra repetida ou letra inexistente são erro. Não há nota parcial.
 */
export function isAnswerCorrect(question: SimuladoQuestion, selected: readonly string[]): boolean {
  const correct = new Set(question.alternatives.filter((alternative) => alternative.isCorrect).map((alternative) => alternative.letter));
  if (selected.length !== correct.size) {
    return false;
  }
  const marked = new Set(selected);
  return marked.size === correct.size && [...marked].every((letter) => correct.has(letter));
}

export function scoreAttempt(input: ScoringInput, answers: SimuladoAnswers): AttemptScore {
  const hitsByDomain = new Map<string, { correct: number; total: number }>();
  let correct = 0;

  for (const question of input.questions) {
    const entry = hitsByDomain.get(question.domainId) ?? { correct: 0, total: 0 };
    entry.total += 1;
    if (isAnswerCorrect(question, answers[question.id] ?? [])) {
      entry.correct += 1;
      correct += 1;
    }
    hitsByDomain.set(question.domainId, entry);
  }

  const total = input.questions.length;
  return {
    correct,
    total,
    percent: displayPercent(correct, total),
    // Inteiros: acertos / total >= corte / 100, sem passar pelo percentual arredondado.
    passed: total > 0 && correct * 100 >= input.passingScorePercent * total,
    byDomain: input.domains.map((domain) => {
      const entry = hitsByDomain.get(domain.id) ?? { correct: 0, total: 0 };
      return { domainId: domain.id, name: domain.name, correct: entry.correct, total: entry.total, percent: displayPercent(entry.correct, entry.total) };
    }),
  };
}
