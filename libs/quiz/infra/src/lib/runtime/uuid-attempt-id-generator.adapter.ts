import { Injectable } from '@nestjs/common';
import type { AttemptIdGenerator } from '@studyforge/quiz/application';
import { randomUUID } from 'node:crypto';

/** UUID v4 do Node (CSPRNG): imprevisível. Sem autenticação, o id da tentativa é a barreira de acesso. */
@Injectable()
export class UuidAttemptIdGenerator implements AttemptIdGenerator {
  generate(): string {
    return randomUUID();
  }
}
