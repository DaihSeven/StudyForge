import type { EntityId } from '@studyforge/shared/domain';
import type { ExamAttempt } from '@studyforge/quiz/domain';

/** Persistência das tentativas (Prisma/PostgreSQL em produção; a versão em memória existe só para testes). */
export interface ExamAttemptRepository {
  /**
   * Cria ou atualiza a tentativa. Tentativa já FINALIZADA no armazenamento não muda mais (REGRAS_DO_PRODUTO, seção 10):
   * gravar de novo o mesmo estado finalizado não faz nada; gravar qualquer outro estado lança `AttemptAlreadyFinishedError`.
   */
  save(attempt: ExamAttempt): Promise<void>;
  findById(id: EntityId): Promise<ExamAttempt | null>;
  /** Todas as tentativas do aluno (usado para saber que questões ele já viu). */
  listByStudent(studentId: string): Promise<readonly ExamAttempt[]>;
  /** Remove todas as tentativas do aluno (exclusão da conta, REGRAS_DO_PRODUTO, seção 10). Devolve quantas removeu. */
  deleteByStudent(studentId: string): Promise<number>;
}

export const EXAM_ATTEMPT_REPOSITORY_TOKEN = Symbol('ExamAttemptRepository');
