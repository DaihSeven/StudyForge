import { Module } from '@nestjs/common';
import {
  ATTEMPT_ID_GENERATOR_TOKEN,
  ConfirmAnswerUseCase,
  CURRENT_STUDENT_TOKEN,
  EXAM_ATTEMPT_REPOSITORY_TOKEN,
  EXAM_CLOCK_TOKEN,
  EXAM_SOURCE_TOKEN,
  FinishExamAttemptUseCase,
  GetExamAttemptResultUseCase,
  GetExamAttemptUseCase,
  SelectAnswerUseCase,
  StartExamAttemptUseCase,
} from '@studyforge/quiz/application';
import { InMemoryExamAttemptRepository } from './exam-attempt/in-memory-exam-attempt.repository';
import { FictitiousExamSource } from './exam-source/fictitious-exam.source';
import { DEMO_STUDENT_ENV_TOKEN, DemoCurrentStudent } from './runtime/demo-current-student.adapter';
import { SystemExamClock } from './runtime/system-exam-clock.adapter';
import { UuidAttemptIdGenerator } from './runtime/uuid-attempt-id-generator.adapter';

/**
 * Wiring do contexto quiz: liga os ports de application às implementações da infra e expõe os use cases para a api.
 * Tudo é provisório nesta fatia (exame fictício, tentativas em memória, aluno de demonstração).
 */
@Module({
  providers: [
    { provide: EXAM_SOURCE_TOKEN, useFactory: () => new FictitiousExamSource() },
    { provide: EXAM_ATTEMPT_REPOSITORY_TOKEN, useClass: InMemoryExamAttemptRepository },
    { provide: ATTEMPT_ID_GENERATOR_TOKEN, useClass: UuidAttemptIdGenerator },
    { provide: EXAM_CLOCK_TOKEN, useClass: SystemExamClock },
    { provide: DEMO_STUDENT_ENV_TOKEN, useFactory: () => process.env },
    { provide: CURRENT_STUDENT_TOKEN, useClass: DemoCurrentStudent },
    StartExamAttemptUseCase,
    GetExamAttemptUseCase,
    SelectAnswerUseCase,
    ConfirmAnswerUseCase,
    FinishExamAttemptUseCase,
    GetExamAttemptResultUseCase,
  ],
  exports: [StartExamAttemptUseCase, GetExamAttemptUseCase, SelectAnswerUseCase, ConfirmAnswerUseCase, FinishExamAttemptUseCase, GetExamAttemptResultUseCase],
})
export class QuizInfraModule {}
