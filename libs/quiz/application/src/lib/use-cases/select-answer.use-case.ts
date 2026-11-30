import { Inject, Injectable } from '@nestjs/common';
import type { InvalidExamError } from '@studyforge/quiz/domain';
import type { AttemptProgress, SelectAnswerRequest } from '@studyforge/shared/contracts';
import { err, ok, type Result } from '@studyforge/shared/domain';
import { loadOwnedAttempt, notFound } from '../attempt-access';
import type { AttemptNotFoundError } from '../errors/attempt-not-found.error';
import { toProgress } from '../mappers/attempt.mapper';
import { CURRENT_STUDENT_TOKEN, type CurrentStudent } from '../ports/current-student.port';
import { EXAM_ATTEMPT_REPOSITORY_TOKEN, type ExamAttemptRepository } from '../ports/exam-attempt.repository';
import { EXAM_CLOCK_TOKEN, type ExamClock } from '../ports/exam-clock.port';

/** Marca ou desmarca uma letra. As regras (ordem do estudo, limite de corretas, trava, prazo) são do domínio. */
@Injectable()
export class SelectAnswerUseCase {
  constructor(
    @Inject(EXAM_ATTEMPT_REPOSITORY_TOKEN) private readonly repository: ExamAttemptRepository,
    @Inject(EXAM_CLOCK_TOKEN) private readonly clock: ExamClock,
    @Inject(CURRENT_STUDENT_TOKEN) private readonly student: CurrentStudent,
  ) {}

  async execute(command: SelectAnswerRequest & { readonly attemptId: string }): Promise<Result<AttemptProgress, AttemptNotFoundError | InvalidExamError>> {
    const attempt = await loadOwnedAttempt(this.repository, this.clock, this.student.studentId(), command.attemptId);
    if (!attempt) {
      return err(notFound());
    }
    const now = this.clock.nowMs();
    const next = attempt.select(command.questionId, command.letter, now);
    if (next.isErr()) {
      return err(next.error);
    }
    await this.repository.save(next.value);
    return ok(toProgress(next.value, now));
  }
}
