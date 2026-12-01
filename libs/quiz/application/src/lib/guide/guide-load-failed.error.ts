import { DomainError } from '@studyforge/shared/domain';
import type { GuideLoadIssue } from './guide-source.port';

/** Um ou mais guias inválidos: a API não sobe. A mensagem lista TODOS os problemas de TODOS os arquivos (arquivo, linha, código, motivo). */
export class GuideLoadFailedError extends DomainError<'GUIDES_INVALID'> {
  constructor(readonly issues: readonly GuideLoadIssue[]) {
    super('GUIDES_INVALID', `Invalid certification guide(s), ${issues.length} problem(s):\n${issues.map((i) => `  ${i.file}${i.line > 0 ? `:${i.line}` : ''} [${i.code}] ${i.message}`).join('\n')}`);
  }
}
