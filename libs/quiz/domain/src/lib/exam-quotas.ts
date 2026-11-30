import { err, ok, type Result } from '@studyforge/shared/domain';
import { InvalidExamError } from './invalid-exam.error';

export interface QuotaDomain {
  readonly id: string;
  readonly weightPercent: number;
}

export interface DomainQuota {
  readonly domainId: string;
  readonly quota: number;
}

/**
 * Cotas por domínio pelo método do MAIOR RESTO, em aritmética inteira (ADR-008 item 3, mantido pelo ADR-011):
 * produto = peso x N; cota base = produto div 100; resto = produto mod 100. As questões que faltam vão para os
 * maiores restos. Desempate determinístico: em resto igual, o domínio de MAIOR PESO; persistindo o empate,
 * o de MENOR CÓDIGO de domínio (ordem alfabética). A saída mantém a ordem da entrada.
 */
export function computeDomainQuotas(domains: readonly QuotaDomain[], size: number): Result<readonly DomainQuota[], InvalidExamError> {
  const weightSum = domains.reduce((sum, domain) => sum + domain.weightPercent, 0);
  const validWeights = domains.every((domain) => Number.isInteger(domain.weightPercent) && domain.weightPercent >= 0);
  if (domains.length === 0 || !Number.isInteger(size) || size < 1 || !validWeights || weightSum !== 100) {
    return err(new InvalidExamError('INVALID_QUOTA_INPUT', 'Quotas need an integer size >= 1 and domain weights that add up to exactly 100.', { size, weightSum }));
  }

  const rows = domains.map((domain) => {
    const product = domain.weightPercent * size;
    return { id: domain.id, weight: domain.weightPercent, quota: Math.floor(product / 100), remainder: product % 100 };
  });
  let missing = size - rows.reduce((sum, row) => sum + row.quota, 0);

  const byPriority = [...rows].sort((a, b) => b.remainder - a.remainder || b.weight - a.weight || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  for (const row of byPriority) {
    if (missing === 0) {
      break;
    }
    row.quota += 1;
    missing -= 1;
  }
  return ok(rows.map((row) => Object.freeze({ domainId: row.id, quota: row.quota })));
}
