import { Inject, Injectable, Optional, ServiceUnavailableException } from '@nestjs/common';
import type { CurrentStudent } from '@studyforge/quiz/application';

export const DEMO_STUDENT_ENV_TOKEN = Symbol('DemoStudentEnv');
export const DEMO_STUDENT_ENV_VAR = 'DEMO_STUDENT_ID';

/**
 * TEMPORÁRIO até o Marco 3.2 (autenticação). O aluno da requisição é o id de demonstração da variável de ambiente
 * DO SERVIDOR `DEMO_STUDENT_ID` (nunca `NEXT_PUBLIC_*`: o navegador não escolhe nem vê quem é o aluno).
 * RISCO ACEITO: qualquer cliente que alcance a API age como esse aluno; o id (UUID) da tentativa é a única barreira.
 * Não expor a API publicamente antes do Marco 3.2. Sem a variável, responde 503 com uma mensagem clara.
 */
@Injectable()
export class DemoCurrentStudent implements CurrentStudent {
  constructor(@Optional() @Inject(DEMO_STUDENT_ENV_TOKEN) private readonly env: Readonly<Record<string, string | undefined>> = process.env) {}

  studentId(): string {
    const value = this.env[DEMO_STUDENT_ENV_VAR]?.trim();
    if (!value) {
      throw new ServiceUnavailableException({
        code: 'DEMO_STUDENT_NOT_CONFIGURED',
        message: `Set ${DEMO_STUDENT_ENV_VAR} on the API server (temporary, until authentication in Marco 3.2).`,
      });
    }
    return value;
  }
}
