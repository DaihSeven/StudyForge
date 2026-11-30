import { Inject, Injectable } from '@nestjs/common';
import type { InvalidExamError } from '@studyforge/quiz/domain';
import type { ExamAttemptResult } from '@studyforge/shared/contracts';
import { err, ok, type Result } from '@studyforge/shared/domain';
import { loadOwnedAttempt, notFound } from '../attempt-access';
import type { AttemptNotFoundError } from '../errors/attempt-not-found.error';
import { toResult } from '../mappers/attempt.mapper';
import { CURRENT_STUDENT_TOKEN, type CurrentStudent } from '../ports/current-student.port';
import { EXAM_ATTEMPT_REPOSITORY_TOKEN, type ExamAttemptRepository } from '../ports/exam-attempt.repository';
import { EXAM_CLOCK_TOKEN, type ExamClock } from '../ports/exam-clock.port';

/** Finaliza a tentativa (por TIMEOUT se o prazo já esgotou) e devolve o resultado. Finalizada, não muda mais. */
@Injectable()
export class FinishExamAttemptUseCase {
  constructor(
    @Inject(EXAM_ATTEMPT_REPOSITORY_TOKEN) private readonly repository: ExamAttemptRepository,
    @Inject(EXAM_CLOCK_TOKEN) private readonly clock: ExamClock,
    @Inject(CURRENT_STUDENT_TOKEN) private readonly student: CurrentStudent,
  ) {}

  async execute(command: { readonly attemptId: string }): Promise<Result<ExamAttemptResult, AttemptNotFoundError | InvalidExamError>> {
    const attempt = await loadOwnedAttempt(this.repository, this.clock, this.student.studentId(), command.attemptId);
    if (!attempt) {
      return err(notFound());
    }
    const finished = attempt.finish(this.clock.nowMs());
    if (finished.isErr()) {
      return err(finished.error);
    }
    await this.repository.save(finished.value);
    const outcome = finished.value.outcome();
    return outcome.isErr() ? err(outcome.error) : ok(toResult(outcome.value));
  }
}
