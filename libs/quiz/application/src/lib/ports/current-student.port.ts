/**
 * Quem é o aluno da requisição. TEMPORÁRIO até o Marco 3.2 (autenticação): a implementação devolve um id de aluno
 * de demonstração vindo de variável de ambiente do SERVIDOR. Risco aceito, registrado no AGENT.md.
 */
export interface CurrentStudent {
  studentId(): string;
}

export const CURRENT_STUDENT_TOKEN = Symbol('CurrentStudent');
