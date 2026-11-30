import { EntityId } from '@studyforge/shared/domain';
import type { ExamAttempt } from '@studyforge/quiz/domain';
import { AttemptNotFoundError } from './errors/attempt-not-found.error';
import type { ExamAttemptRepository } from './ports/exam-attempt.repository';
import type { ExamClock } from './ports/exam-clock.port';

/**
 * Carrega a tentativa do aluno da requisição e aplica o prazo: se a prova esgotou, ela é finalizada por TIMEOUT e GRAVADA
 * antes de qualquer outra operação (envio automático). Tentativa inexistente, id malformado e tentativa de outro aluno
 * dão o MESMO erro (`AttemptNotFoundError`).
 */
export async function loadOwnedAttempt(
  repository: ExamAttemptRepository,
  clock: ExamClock,
  studentId: string,
  attemptId: string,
): Promise<ExamAttempt | null> {
  let id: EntityId;
  try {
    id = EntityId.create(attemptId);
  } catch {
    return null;
  }
  const found = await repository.findById(id);
  if (!found || found.state.owner.studentId.value !== studentId) {
    return null;
  }
  const settled = found.settle(clock.nowMs());
  if (settled !== found) {
    await repository.save(settled);
  }
  return settled;
}

export const notFound = () => new AttemptNotFoundError();
