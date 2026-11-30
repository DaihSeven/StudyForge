import { Inject, Injectable } from '@nestjs/common';
import { ExamAttempt, type InvalidExamError } from '@studyforge/quiz/domain';
import type { ExamAttemptView, StartExamAttemptRequest } from '@studyforge/shared/contracts';
import { EntityId, err, ok, type Result } from '@studyforge/shared/domain';
import { toView } from '../mappers/attempt.mapper';
import { ATTEMPT_ID_GENERATOR_TOKEN, type AttemptIdGenerator } from '../ports/attempt-id-generator.port';
import { CURRENT_STUDENT_TOKEN, type CurrentStudent } from '../ports/current-student.port';
import { EXAM_ATTEMPT_REPOSITORY_TOKEN, type ExamAttemptRepository } from '../ports/exam-attempt.repository';
import { EXAM_CLOCK_TOKEN, type ExamClock } from '../ports/exam-clock.port';
import { EXAM_SOURCE_TOKEN, type ExamSource } from '../ports/exam-source.port';

/** Inicia a tentativa de um simulado geral do aluno da requisição, no modo escolhido. Devolve a visão SEM gabarito. */
@Injectable()
export class StartExamAttemptUseCase {
  constructor(
    @Inject(EXAM_SOURCE_TOKEN) private readonly source: ExamSource,
    @Inject(EXAM_ATTEMPT_REPOSITORY_TOKEN) private readonly repository: ExamAttemptRepository,
    @Inject(ATTEMPT_ID_GENERATOR_TOKEN) private readonly ids: AttemptIdGenerator,
    @Inject(EXAM_CLOCK_TOKEN) private readonly clock: ExamClock,
    @Inject(CURRENT_STUDENT_TOKEN) private readonly student: CurrentStudent,
  ) {}

  async execute(command: StartExamAttemptRequest): Promise<Result<ExamAttemptView, InvalidExamError>> {
    const { profile, questions } = await this.source.loadGeneralExam();
    const now = this.clock.nowMs();
    const started = ExamAttempt.start({
      id: EntityId.create(this.ids.generate()),
      owner: { kind: 'GENERAL', studentId: EntityId.create(this.student.studentId()) },
      profile,
      questions,
      mode: command.mode,
      now,
    });
    if (started.isErr()) {
      return err(started.error);
    }
    await this.repository.save(started.value);
    return ok(toView(started.value, now));
  }
}
