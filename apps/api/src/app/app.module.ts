import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { CertificationsModule } from '../modules/certifications/certifications.module';
import { DraftQuestionModule } from '../modules/draft-question/draft-question.module';
import { ExamAttemptModule } from '../modules/exam-attempt/exam-attempt.module';

@Module({
  imports: [CertificationsModule, DraftQuestionModule, ExamAttemptModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
