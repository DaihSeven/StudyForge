import { computeDomainQuotas } from './exam-quotas';

const d = (...weights: [string, number][]) => weights.map(([id, weightPercent]) => ({ id, weightPercent }));
const quotas = (domains: ReturnType<typeof d>, size: number) => computeDomainQuotas(domains, size).getOrThrow().map((q) => q.quota);

describe('computeDomainQuotas — maior resto, aritmética inteira (ADR-008 item 3)', () => {
  it('Exemplo A do ADR-008: 65 questões, pesos 30/26/24/20 -> 19/17/16/13', () => {
    expect(quotas(d(['A', 30], ['B', 26], ['C', 24], ['D', 20]), 65)).toEqual([19, 17, 16, 13]);
  });

  it('Exemplo B do ADR-008: 25 questões, empate de resto entre C e D, ganha o maior peso -> 9/7/6/3', () => {
    expect(quotas(d(['A', 36], ['B', 28], ['C', 22], ['D', 14]), 25)).toEqual([9, 7, 6, 3]);
  });

  it('fixture fictício: 25 questões, pesos 40/28/20/12 -> 10/7/5/3 sem frações', () => {
    expect(quotas(d(['D1', 40], ['D2', 28], ['D3', 20], ['D4', 12]), 25)).toEqual([10, 7, 5, 3]);
  });

  it('65 x 24% = 15,6 resolve pelo maior resto', () => {
    const result = quotas(d(['A', 24], ['B', 76]), 65);
    expect(result).toEqual([16, 49]);
  });

  it('returns the quotas with their domain ids, in the input order', () => {
    expect(computeDomainQuotas(d(['Z', 60], ['A', 40]), 10).getOrThrow()).toEqual([
      { domainId: 'Z', quota: 6 },
      { domainId: 'A', quota: 4 },
    ]);
  });

  it('breaks a tie of remainder AND weight by the smallest domain code (alphabetical)', () => {
    // 50/50 com 1 questão: restos iguais (50), pesos iguais; ganha "A" mesmo vindo depois na entrada
    expect(computeDomainQuotas(d(['Z', 50], ['A', 50]), 1).getOrThrow()).toEqual([
      { domainId: 'Z', quota: 0 },
      { domainId: 'A', quota: 1 },
    ]);
  });

  it('breaks a tie of remainder by the heavier weight even if it comes last in the input', () => {
    // 25 questões, 22 e 14: restos 50 e 50; falta 1; ganha o de peso 22
    expect(quotas(d(['D', 14], ['C', 22], ['A', 36], ['B', 28]), 25)).toEqual([3, 6, 9, 7]);
  });

  it('gives extra questions to several domains when more than one is missing', () => {
    // 3 domínios de ~33%, 10 questões: bases 3/3/3, falta 1 -> resto 30 empatado; peso 34 ganha
    expect(quotas(d(['A', 33], ['B', 33], ['C', 34]), 10)).toEqual([3, 3, 4]);
    // 5 questões: produtos 165/165/170 -> bases 1/1/1, faltam 2; restos 65/65/70 -> C, depois A (menor código)
    expect(quotas(d(['A', 33], ['B', 33], ['C', 34]), 5)).toEqual([2, 1, 2]);
  });

  it('always adds up to the exam size', () => {
    for (const size of [1, 2, 3, 7, 25, 64, 65, 99, 100, 101]) {
      expect(quotas(d(['A', 17], ['B', 23], ['C', 11], ['D', 49]), size).reduce((a, b) => a + b, 0)).toBe(size);
    }
  });

  it('is deterministic: the same input gives the same output', () => {
    const input = d(['A', 25], ['B', 25], ['C', 25], ['D', 25]);
    expect(quotas(input, 6)).toEqual(quotas(input, 6));
    expect(quotas(input, 6)).toEqual([2, 2, 1, 1]);
  });

  it('accepts a zero weight (the domain gets no question)', () => {
    expect(quotas(d(['A', 100], ['B', 0]), 25)).toEqual([25, 0]);
  });

  it('a single domain gets all the questions', () => {
    expect(quotas(d(['A', 100]), 65)).toEqual([65]);
  });

  it.each([[0], [-3], [2.5]])('rejects size %s', (size) => {
    const result = computeDomainQuotas(d(['A', 100]), size);
    expect(result.isErr() && result.error.code).toBe('INVALID_QUOTA_INPUT');
  });

  it('rejects weights that do not add up to 100, and no domains', () => {
    expect(computeDomainQuotas(d(['A', 60], ['B', 30]), 10).isErr()).toBe(true);
    expect(computeDomainQuotas([], 10).isErr()).toBe(true);
  });
});
