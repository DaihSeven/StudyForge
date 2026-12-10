import { DomainError } from '@studyforge/shared/domain';

/**
 * O repositório recusou gravar sobre uma tentativa já finalizada (REGRAS_DO_PRODUTO, seção 10). O agregado já impede a mudança;
 * esta é a segunda barreira, na persistência, para que nenhum caminho (concorrência, código novo) altere um resultado fechado.
 */
export class AttemptAlreadyFinishedError extends DomainError<'ATTEMPT_ALREADY_FINISHED'> {
  constructor(attemptId: string) {
    super('ATTEMPT_ALREADY_FINISHED', `Exam attempt "${attemptId}" is already finished and cannot be changed.`);
  }
}
