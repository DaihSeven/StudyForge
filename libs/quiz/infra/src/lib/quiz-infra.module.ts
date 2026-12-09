import { Module } from '@nestjs/common';
import {
  ATTEMPT_ID_GENERATOR_TOKEN,
  ConfirmAnswerUseCase,
  CURRENT_STUDENT_TOKEN,
  EXAM_ATTEMPT_REPOSITORY_TOKEN,
  EXAM_CLOCK_TOKEN,
  FinishExamAttemptUseCase,
  GetExamAttemptResultUseCase,
  GetExamAttemptUseCase,
  RANDOM_SOURCE_TOKEN,
  SEEN_QUESTIONS_TOKEN,
  SelectAnswerUseCase,
  StartGeneralExamUseCase,
} from '@studyforge/quiz/application';
import { PrismaExamAttemptRepository } from './exam-attempt/prisma-exam-attempt.repository';
import { PrismaModule } from '@studyforge/shared/prisma';
import { CertificationInfraModule } from './guide/certification-infra.module';
import { AttemptHistorySeenQuestions } from './question-bank/attempt-history-seen-questions';
import { QuestionBankInfraModule } from './question-bank/question-bank-infra.module';
import { CryptoRandomSource } from './runtime/crypto-random-source.adapter';
import { DEMO_STUDENT_ENV_TOKEN, DemoCurrentStudent } from './runtime/demo-current-student.adapter';
import { SystemExamClock } from './runtime/system-exam-clock.adapter';
import { UuidAttemptIdGenerator } from './runtime/uuid-attempt-id-generator.adapter';

/**
 * Wiring do contexto quiz: liga os ports de application às implementações da infra e expõe os use cases para a api.
 * O banco geral é o Prisma/PostgreSQL (QuestionBankInfraModule) e os guias vêm do roteador (CertificationInfraModule).
 * As tentativas são do Prisma/PostgreSQL (`PrismaExamAttemptRepository`): reiniciar a API não as perde nem zera o "visto", que vem delas.
 * Ainda provisório: aluno de demonstração (até o Marco 3.2).
 */
@Module({
  imports: [PrismaModule, QuestionBankInfraModule, CertificationInfraModule],
  providers: [
    { provide: EXAM_ATTEMPT_REPOSITORY_TOKEN, useClass: PrismaExamAttemptRepository },
    { provide: ATTEMPT_ID_GENERATOR_TOKEN, useClass: UuidAttemptIdGenerator },
    { provide: EXAM_CLOCK_TOKEN, useClass: SystemExamClock },
    { provide: DEMO_STUDENT_ENV_TOKEN, useFactory: () => process.env },
    { provide: CURRENT_STUDENT_TOKEN, useClass: DemoCurrentStudent },
    { provide: SEEN_QUESTIONS_TOKEN, useClass: AttemptHistorySeenQuestions },
    { provide: RANDOM_SOURCE_TOKEN, useClass: CryptoRandomSource },
    StartGeneralExamUseCase,
    GetExamAttemptUseCase,
    SelectAnswerUseCase,
    ConfirmAnswerUseCase,
    FinishExamAttemptUseCase,
    GetExamAttemptResultUseCase,
  ],
  exports: [StartGeneralExamUseCase, GetExamAttemptUseCase, SelectAnswerUseCase, ConfirmAnswerUseCase, FinishExamAttemptUseCase, GetExamAttemptResultUseCase],
})
export class QuizInfraModule {}
