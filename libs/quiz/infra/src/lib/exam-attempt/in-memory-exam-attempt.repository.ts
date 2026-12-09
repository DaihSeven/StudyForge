import { Injectable } from '@nestjs/common';
import { AttemptAlreadyFinishedError, type ExamAttemptRepository } from '@studyforge/quiz/application';
import type { ExamAttempt } from '@studyforge/quiz/domain';
import type { EntityId } from '@studyforge/shared/domain';
import { isDeepStrictEqual } from 'node:util';

/**
 * Tentativas em memória. SÓ PARA TESTES (como o `InMemoryQuestionBank`): nenhum módulo a liga. Em produção, as tentativas
 * são do `PrismaExamAttemptRepository` e sobrevivem a reiniciar a API. Cumpre o mesmo contrato do repositório real.
 */
@Injectable()
export class InMemoryExamAttemptRepository implements ExamAttemptRepository {
  private readonly attempts = new Map<string, ExamAttempt>();

  async save(attempt: ExamAttempt): Promise<void> {
    const stored = this.attempts.get(attempt.id.value);
    if (stored?.isFinished) {
      if (attempt.isFinished && isDeepStrictEqual(stored.state, attempt.state)) {
        return;
      }
      throw new AttemptAlreadyFinishedError(attempt.id.value);
    }
    this.attempts.set(attempt.id.value, attempt);
  }

  async findById(id: EntityId): Promise<ExamAttempt | null> {
    return this.attempts.get(id.value) ?? null;
  }

  async listByStudent(studentId: string): Promise<readonly ExamAttempt[]> {
    return [...this.attempts.values()].filter((attempt) => attempt.state.owner.studentId.value === studentId);
  }

  async deleteByStudent(studentId: string): Promise<number> {
    const ids = [...this.attempts.values()].filter((attempt) => attempt.state.owner.studentId.value === studentId).map((attempt) => attempt.id.value);
    ids.forEach((id) => this.attempts.delete(id));
    return ids.length;
  }
}
