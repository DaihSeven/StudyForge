import type { EntityId } from '@studyforge/shared/domain';
import type { ExamAttempt } from '@studyforge/quiz/domain';

/** Persistência das tentativas. Nesta fatia a implementação é em memória (ver quiz/infra). */
export interface ExamAttemptRepository {
  save(attempt: ExamAttempt): Promise<void>;
  findById(id: EntityId): Promise<ExamAttempt | null>;
}

export const EXAM_ATTEMPT_REPOSITORY_TOKEN = Symbol('ExamAttemptRepository');
