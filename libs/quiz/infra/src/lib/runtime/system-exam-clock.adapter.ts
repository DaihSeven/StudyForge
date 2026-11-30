import { Injectable } from '@nestjs/common';
import type { ExamClock } from '@studyforge/quiz/application';

@Injectable()
export class SystemExamClock implements ExamClock {
  nowMs(): number {
    return Date.now();
  }
}
