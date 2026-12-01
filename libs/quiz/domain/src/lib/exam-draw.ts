import { err, ok, type Result } from '@studyforge/shared/domain';
import type { ExamProfile } from './exam-profile';
import { computeDomainQuotas } from './exam-quotas';
import { InvalidExamError } from './invalid-exam.error';

/** Fonte de números aleatórios em [0, 1). Entra por parâmetro: o domínio nunca chama `Math.random`, e os testes usam uma fonte determinística. */
export interface RandomSource {
  next(): number;
}

/** Uma questão do banco que pode ser sorteada: só o id e o domínio (o sorteio não precisa do resto). */
export interface DrawCandidate {
  readonly id: string;
  readonly domainId: string;
}

export interface DomainShortage {
  readonly domainId: string;
  readonly domainName: string;
  readonly quota: number;
  readonly available: number;
  readonly missing: number;
}

/** O banco não tem questões suficientes em um ou mais domínios. Traz TODOS os domínios que faltam, cada um com a sua falta. */
export class InsufficientQuestionsError extends InvalidExamError {
  constructor(readonly shortages: readonly DomainShortage[]) {
    const first = shortages[0];
    super(
      'INSUFFICIENT_DOMAIN_QUESTIONS',
      `Not enough questions in the bank: ${shortages.map((s) => `${s.domainId} (has ${s.available}, needs ${s.quota}, missing ${s.missing})`).join('; ')}.`,
      first ? { domainId: first.domainId, quota: first.quota, available: first.available, missing: first.missing } : {},
    );
  }
}

/** Fisher-Yates sobre uma cópia. `next()` fora de [0, 1) é contido no índice válido. */
function shuffle<T>(items: readonly T[], random: RandomSource): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const pick = Math.min(index, Math.max(0, Math.floor(random.next() * (index + 1))));
    [result[index], result[pick]] = [result[pick], result[index]];
  }
  return result;
}

/**
 * Sorteio do simulado geral (REGRAS_DO_PRODUTO, seção 8; ADR-008, mantido pelo ADR-011). Devolve os ids sorteados.
 * 1. O tamanho precisa ser um dos oferecidos pelo perfil.
 * 2. A cota de cada domínio vem do perfil, pelo maior resto.
 * 3. Se o TOTAL de algum domínio (visto ou não) for menor que a cota, RECUSA e informa todos os domínios que faltam. Nunca completa com outro domínio.
 * 4. Em cada domínio, prefere as questões que o aluno ainda não viu; só se faltarem completa com vistas DO MESMO domínio.
 * 5. Embaralha o conjunto final, para os domínios não saírem em bloco. Sem repetição.
 * Questões de domínios que não existem no perfil e ids repetidos no banco são ignorados.
 */
export function drawExamQuestionIds(
  profile: ExamProfile,
  size: number,
  candidates: readonly DrawCandidate[],
  seenIds: ReadonlySet<string>,
  random: RandomSource,
): Result<readonly string[], InvalidExamError> {
  if (!profile.props.examSizes.includes(size)) {
    return err(new InvalidExamError('SIZE_NOT_OFFERED', `Size ${size} is not offered by this exam (${profile.props.examSizes.join(', ')}).`, { size }));
  }
  const quotas = computeDomainQuotas(profile.props.domains.map((domain) => ({ id: domain.id, weightPercent: domain.weightPercent })), size);
  if (quotas.isErr()) {
    return err(quotas.error);
  }

  const idsByDomain = new Map<string, Set<string>>(profile.props.domains.map((domain) => [domain.id, new Set<string>()]));
  for (const candidate of candidates) {
    idsByDomain.get(candidate.domainId)?.add(candidate.id);
  }

  const shortages: DomainShortage[] = [];
  for (const { domainId, quota } of quotas.value) {
    const available = idsByDomain.get(domainId)?.size ?? 0;
    if (available < quota) {
      shortages.push({ domainId, domainName: profile.domain(domainId)?.name ?? domainId, quota, available, missing: quota - available });
    }
  }
  if (shortages.length > 0) {
    return err(new InsufficientQuestionsError(shortages));
  }

  const chosen: string[] = [];
  for (const { domainId, quota } of quotas.value) {
    const ids = [...(idsByDomain.get(domainId) ?? [])];
    const unseen = shuffle(ids.filter((id) => !seenIds.has(id)), random);
    const seen = shuffle(ids.filter((id) => seenIds.has(id)), random);
    chosen.push(...[...unseen, ...seen].slice(0, quota));
  }
  return ok(shuffle(chosen, random));
}
