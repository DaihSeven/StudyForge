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

/** Resultado de uma tentativa já finalizada (inclusive por TIMEOUT detectado agora). Antes disso, erro. */
@Injectable()
export class GetExamAttemptResultUseCase {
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
    const outcome = attempt.outcome();
    return outcome.isErr() ? err(outcome.error) : ok(toResult(outcome.value));
  }
}
