import { DomainError } from '@studyforge/shared/domain';

/** A tentativa não existe OU é de outro aluno: as duas situações são indistinguíveis de fora, para não revelar que o id existe. */
export class AttemptNotFoundError extends DomainError<'ATTEMPT_NOT_FOUND'> {
  constructor() {
    super('ATTEMPT_NOT_FOUND', 'Exam attempt not found.');
  }
}
