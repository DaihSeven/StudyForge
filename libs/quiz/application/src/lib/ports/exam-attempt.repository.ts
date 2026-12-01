import type { EntityId } from '@studyforge/shared/domain';
import type { ExamAttempt } from '@studyforge/quiz/domain';

/** Persistência das tentativas. Nesta fatia a implementação é em memória (ver quiz/infra). */
export interface ExamAttemptRepository {
  save(attempt: ExamAttempt): Promise<void>;
  findById(id: EntityId): Promise<ExamAttempt | null>;
  /** Todas as tentativas do aluno (usado para saber que questões ele já viu). */
  listByStudent(studentId: string): Promise<readonly ExamAttempt[]>;
}

export const EXAM_ATTEMPT_REPOSITORY_TOKEN = Symbol('ExamAttemptRepository');
