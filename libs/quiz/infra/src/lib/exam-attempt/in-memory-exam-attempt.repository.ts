import { Injectable } from '@nestjs/common';
import type { ExamAttempt } from '@studyforge/quiz/domain';
import type { ExamAttemptRepository } from '@studyforge/quiz/application';
import type { EntityId } from '@studyforge/shared/domain';

/**
 * Tentativas em memória do processo da API. TEMPORÁRIO: reiniciar a API perde as tentativas. Sai quando
 * houver persistência (Prisma) das tentativas, em fatia própria.
 */
@Injectable()
export class InMemoryExamAttemptRepository implements ExamAttemptRepository {
  private readonly attempts = new Map<string, ExamAttempt>();

  async save(attempt: ExamAttempt): Promise<void> {
    this.attempts.set(attempt.id.value, attempt);
  }

  async findById(id: EntityId): Promise<ExamAttempt | null> {
    return this.attempts.get(id.value) ?? null;
  }

  async listByStudent(studentId: string): Promise<readonly ExamAttempt[]> {
    return [...this.attempts.values()].filter((attempt) => attempt.state.owner.studentId.value === studentId);
  }
}
