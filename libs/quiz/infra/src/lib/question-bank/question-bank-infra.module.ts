import { Module } from '@nestjs/common';
import { LoadQuestionBankUseCase, QUESTION_BANK_TOKEN } from '@studyforge/quiz/application';
import { PrismaModule } from '@studyforge/shared/prisma';
import { CertificationInfraModule } from '../guide/certification-infra.module';
import { PrismaQuestionBank } from './prisma-question-bank';

/** Banco geral (Prisma/PostgreSQL) e a carga dele pelo admin. Usado pelo módulo do quiz e pelo CLI `load-bank`. */
@Module({
  imports: [PrismaModule, CertificationInfraModule],
  providers: [{ provide: QUESTION_BANK_TOKEN, useClass: PrismaQuestionBank }, LoadQuestionBankUseCase],
  exports: [QUESTION_BANK_TOKEN, LoadQuestionBankUseCase],
})
export class QuestionBankInfraModule {}
