import { Inject, Injectable } from '@nestjs/common';
import type { ExamAttemptView } from '@studyforge/shared/contracts';
import { err, ok, type Result } from '@studyforge/shared/domain';
import { loadOwnedAttempt, notFound } from '../attempt-access';
import type { AttemptNotFoundError } from '../errors/attempt-not-found.error';
import { toView } from '../mappers/attempt.mapper';
import { CURRENT_STUDENT_TOKEN, type CurrentStudent } from '../ports/current-student.port';
import { EXAM_ATTEMPT_REPOSITORY_TOKEN, type ExamAttemptRepository } from '../ports/exam-attempt.repository';
import { EXAM_CLOCK_TOKEN, type ExamClock } from '../ports/exam-clock.port';

/** Devolve a visão da tentativa (para retomar a tela). Se o prazo da prova esgotou, ela já vem finalizada. */
@Injectable()
export class GetExamAttemptUseCase {
  constructor(
    @Inject(EXAM_ATTEMPT_REPOSITORY_TOKEN) private readonly repository: ExamAttemptRepository,
    @Inject(EXAM_CLOCK_TOKEN) private readonly clock: ExamClock,
    @Inject(CURRENT_STUDENT_TOKEN) private readonly student: CurrentStudent,
  ) {}

  async execute(command: { readonly attemptId: string }): Promise<Result<ExamAttemptView, AttemptNotFoundError>> {
    const attempt = await loadOwnedAttempt(this.repository, this.clock, this.student.studentId(), command.attemptId);
    return attempt ? ok(toView(attempt, this.clock.nowMs())) : err(notFound());
  }
}
