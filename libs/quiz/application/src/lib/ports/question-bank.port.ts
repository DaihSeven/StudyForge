import type { DrawCandidate, ExamQuestionProps } from '@studyforge/quiz/domain';

/** Uma questão aprovada do banco geral, com a versão do guia contra a qual foi validada (ADR-008, mantido pelo ADR-011). */
export interface BankQuestion {
  readonly props: ExamQuestionProps;
  readonly guideVersion: string;
}

/**
 * Banco geral de questões (REGRAS_DO_PRODUTO, seção 8). Recurso da plataforma: não tem organização. Só guarda questão aprovada;
 * só o admin grava (use case `LoadQuestionBank`). O núcleo do quiz não sabe onde o banco vive (Prisma/Postgres na infra).
 */
export interface QuestionBank {
  /** Ids e domínios de todas as questões da certificação na versão do guia. O sorteio trabalha só com isso. */
  listApprovedCandidates(certificationCode: string, guideVersion: string): Promise<readonly DrawCandidate[]>;
  /** As questões completas dos ids pedidos (ids que não existem não voltam). */
  findByIds(ids: readonly string[]): Promise<readonly BankQuestion[]>;
  /** Cria ou atualiza (pelo id). Todas as questões do lote já foram validadas contra o guia. */
  saveMany(questions: readonly BankQuestion[]): Promise<void>;
}

export const QUESTION_BANK_TOKEN = Symbol('QuestionBank');
