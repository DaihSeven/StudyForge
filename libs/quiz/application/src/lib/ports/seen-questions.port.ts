/**
 * Questões que o aluno já viu naquela certificação (REGRAS_DO_PRODUTO, seção 8: o sorteio prefere as não vistas).
 * "Viu" = a questão está no snapshot de alguma tentativa iniciada do aluno. A implementação atual varre as tentativas do aluno (persistidas).
 */
export interface SeenQuestions {
  idsSeenBy(studentId: string, certificationCode: string): Promise<ReadonlySet<string>>;
}

export const SEEN_QUESTIONS_TOKEN = Symbol('SeenQuestions');
