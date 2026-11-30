import { Inject, Injectable } from '@nestjs/common';
import type { InvalidExamError } from '@studyforge/quiz/domain';
import type { ConfirmAnswerRequest, ConfirmAnswerResponse } from '@studyforge/shared/contracts';
import { err, ok, type Result } from '@studyforge/shared/domain';
import { loadOwnedAttempt, notFound } from '../attempt-access';
import type { AttemptNotFoundError } from '../errors/attempt-not-found.error';
import { toProgress } from '../mappers/attempt.mapper';
import { CURRENT_STUDENT_TOKEN, type CurrentStudent } from '../ports/current-student.port';
import { EXAM_ATTEMPT_REPOSITORY_TOKEN, type ExamAttemptRepository } from '../ports/exam-attempt.repository';
import { EXAM_CLOCK_TOKEN, type ExamClock } from '../ports/exam-clock.port';

/** Modo estudo: confirma a resposta, trava e devolve o feedback (correta, certo ou errado, explicação). */
@Injectable()
export class ConfirmAnswerUseCase {
  constructor(
    @Inject(EXAM_ATTEMPT_REPOSITORY_TOKEN) private readonly repository: ExamAttemptRepository,
    @Inject(EXAM_CLOCK_TOKEN) private readonly clock: ExamClock,
    @Inject(CURRENT_STUDENT_TOKEN) private readonly student: CurrentStudent,
  ) {}

  async execute(command: ConfirmAnswerRequest & { readonly attemptId: string }): Promise<Result<ConfirmAnswerResponse, AttemptNotFoundError | InvalidExamError>> {
    const attempt = await loadOwnedAttempt(this.repository, this.clock, this.student.studentId(), command.attemptId);
    if (!attempt) {
      return err(notFound());
    }
    const now = this.clock.nowMs();
    const confirmed = attempt.confirm(command.questionId, now);
    if (confirmed.isErr()) {
      return err(confirmed.error);
    }
    const feedback = confirmed.value.feedbackFor(command.questionId);
    if (feedback.isErr()) {
      return err(feedback.error);
    }
    await this.repository.save(confirmed.value);
    return ok({
      progress: toProgress(confirmed.value, now),
      feedback: { ...feedback.value, correctLetters: [...feedback.value.correctLetters] },
    });
  }
}
