/**
 * TEMPORÁRIO (Fatia 1): pontuação do simulado. É regra de negócio fora de `domain`, aprovada como
 * exceção à regra 1 do CLAUDE.md. Função pura, sem React: sai na Fatia 3, movida como está para `quiz/domain`.
 */
import type { ExamAnswers, ExamDomain, ExamQuestion, ExamResult } from '@studyforge/shared/contracts';

/** Entrada da pontuação: as questões do simulado e o que o perfil da prova dá (domínios e nota de corte). */
export interface ScoringInput {
  readonly questions: readonly ExamQuestion[];
  readonly domains: readonly ExamDomain[];
  readonly passingScorePercent: number;
}

/** Percentual arredondado para exibição. Nunca use para decidir aprovação. */
function displayPercent(correct: number, total: number): number {
  return total === 0 ? 0 : Math.round((correct * 100) / total);
}

/**
 * Tudo ou nada: só conta se o aluno marcou exatamente as alternativas corretas.
 * Falta, excesso, letra repetida ou letra inexistente são erro. Não há nota parcial.
 */
export function isAnswerCorrect(question: ExamQuestion, selected: readonly string[]): boolean {
  const correct = new Set(question.alternatives.filter((alternative) => alternative.isCorrect).map((alternative) => alternative.letter));
  if (selected.length !== correct.size) {
    return false;
  }
  const marked = new Set(selected);
  return marked.size === correct.size && [...marked].every((letter) => correct.has(letter));
}

export function scoreAttempt(input: ScoringInput, answers: ExamAnswers): ExamResult {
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
