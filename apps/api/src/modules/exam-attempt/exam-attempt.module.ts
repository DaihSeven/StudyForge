import { Module } from '@nestjs/common';
import { QuizInfraModule } from '@studyforge/quiz/infra';
import { ExamAttemptController } from './exam-attempt.controller';

/** Expõe os use cases do quiz (ligados aos ports pelo QuizInfraModule) via HTTP. */
@Module({
  imports: [QuizInfraModule],
  controllers: [ExamAttemptController],
})
export class ExamAttemptModule {}
