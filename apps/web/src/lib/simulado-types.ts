/**
 * TEMPORÁRIO (Fatia 1): tipos locais do simulado, sem React e sem dependências.
 * Saem na Fatia 3, quando o núcleo `quiz` e os contratos de `shared/contracts` existirem.
 */

export type SimuladoMode = 'STUDY' | 'EXAM';

export interface SimuladoAlternative {
  readonly letter: string;
  readonly text: string;
  readonly isCorrect: boolean;
}

export interface SimuladoQuestion {
  readonly id: string;
  readonly domainId: string;
  /** Quantas alternativas o aluno deve marcar (1 ou 2). Dado da questão, não é derivado no código. */
  readonly selectCount: number;
  readonly statement: string;
  readonly alternatives: readonly SimuladoAlternative[];
  readonly explanation: string;
}

export interface SimuladoQuestionType {
  readonly alternatives: number;
  readonly correct: number;
}

export interface SimuladoDomain {
  readonly id: string;
  readonly name: string;
  readonly weightPercent: number;
}

export interface SimuladoProfile {
  readonly fictitious: boolean;
  readonly notice: string;
  readonly certification: { readonly provider: string; readonly name: string; readonly code: string };
  readonly profileVersion: string;
  readonly totalQuestions: number;
  readonly durationMinutes: number;
  readonly passingScorePercent: number;
  readonly questionTypes: readonly SimuladoQuestionType[];
  readonly domains: readonly SimuladoDomain[];
}

export interface SimuladoFixture extends SimuladoProfile {
  readonly questions: readonly SimuladoQuestion[];
}

/** Respostas do aluno: id da questão -> letras marcadas. Questão ausente = em branco. */
export type SimuladoAnswers = Readonly<Record<string, readonly string[]>>;
