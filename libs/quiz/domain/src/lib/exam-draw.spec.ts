import { ExamProfile } from './exam-profile';
import { drawExamQuestionIds, InsufficientQuestionsError, type DrawCandidate } from './exam-draw';
import { profileProps, seededRandom } from '../testing/fixtures';

/** Perfil FICTÍCIO: três domínios com pesos 33/33/34 e tamanhos 10 e 25 (as cotas de 25 são 8/8/9, por maior resto). */
const profile = (overrides = {}) =>
  ExamProfile.create(
    profileProps({
      examSizes: [10, 25],
      domains: [
        { id: 'D1', name: 'Primeiro', description: 'd1', weightPercent: 33 },
        { id: 'D2', name: 'Segundo', description: 'd2', weightPercent: 33 },
        { id: 'D3', name: 'Terceiro', description: 'd3', weightPercent: 34 },
      ],
      ...overrides,
    }),
  ).getOrThrow();

const pool = (counts: Record<string, number>): DrawCandidate[] =>
  Object.entries(counts).flatMap(([domainId, count]) => Array.from({ length: count }, (_, index) => ({ id: `${domainId}-${index}`, domainId })));
const byDomain = (ids: readonly string[]) => ids.reduce<Record<string, number>>((acc, id) => ({ ...acc, [id.split('-')[0]]: (acc[id.split('-')[0]] ?? 0) + 1 }), {});
const draw = (size: number, candidates: DrawCandidate[], seen: string[] = [], seed = 1, p = profile()) => drawExamQuestionIds(p, size, candidates, new Set(seen), seededRandom(seed));

describe('drawExamQuestionIds', () => {
  it('draws the quota of each domain (largest remainder: 25 -> 8/8/9) and exactly `size` ids', () => {
    const ids = draw(25, pool({ D1: 30, D2: 30, D3: 30 })).getOrThrow();
    expect(ids).toHaveLength(25);
    expect(byDomain(ids)).toEqual({ D1: 8, D2: 8, D3: 9 });
  });

  it('never repeats a question and only takes questions of the right domain', () => {
    const candidates = pool({ D1: 12, D2: 12, D3: 12 });
    const ids = draw(25, candidates).getOrThrow();
    expect(new Set(ids).size).toBe(25);
    const domainOf = new Map(candidates.map((c) => [c.id, c.domainId]));
    expect(ids.every((id) => domainOf.get(id) === id.split('-')[0])).toBe(true);
  });

  it('is deterministic for the same seed and varies with another seed', () => {
    const candidates = pool({ D1: 40, D2: 40, D3: 40 });
    expect(draw(25, candidates, [], 7).getOrThrow()).toEqual(draw(25, candidates, [], 7).getOrThrow());
    expect(draw(25, candidates, [], 7).getOrThrow()).not.toEqual(draw(25, candidates, [], 8).getOrThrow());
  });

  it('mixes the domains instead of listing them one after the other', () => {
    const ids = draw(25, pool({ D1: 40, D2: 40, D3: 40 })).getOrThrow();
    const order = ids.map((id) => id.split('-')[0]).join('');
    expect(order).not.toBe([...order].sort().join(''));
  });

  describe('preference for questions the student has not seen', () => {
    it('draws only unseen questions while there are enough of them', () => {
      const candidates = pool({ D1: 10, D2: 10, D3: 10 });
      const seen = candidates.filter((c) => Number(c.id.split('-')[1]) < 5).map((c) => c.id);
      const ids = draw(10, candidates, seen).getOrThrow();
      expect(ids.every((id) => Number(id.split('-')[1]) >= 5)).toBe(true);
    });

    it('takes every unseen question first and completes with seen ones of the SAME domain', () => {
      // quota de D1 em 10 questões é 3; só 2 não vistas -> 2 não vistas + 1 vista, tudo de D1
      const candidates = pool({ D1: 10, D2: 10, D3: 10 });
      const seen = candidates.filter((c) => c.domainId === 'D1' && c.id !== 'D1-0' && c.id !== 'D1-1').map((c) => c.id);
      const ids = draw(10, candidates, seen).getOrThrow();
      const d1 = ids.filter((id) => id.startsWith('D1-'));
      expect(d1).toHaveLength(3);
      expect(d1).toEqual(expect.arrayContaining(['D1-0', 'D1-1']));
    });

    it('does NOT refuse when every question was seen: it draws normally', () => {
      const candidates = pool({ D1: 4, D2: 4, D3: 4 });
      const ids = draw(10, candidates, candidates.map((c) => c.id)).getOrThrow();
      expect(ids).toHaveLength(10);
    });

    it('ignores seen ids that are not in the pool', () => {
      expect(draw(10, pool({ D1: 10, D2: 10, D3: 10 }), ['outra-questao']).isOk()).toBe(true);
    });
  });

  describe('refusal', () => {
    it('refuses when a domain has fewer questions than its quota, naming the domain and how many are missing', () => {
      const result = draw(25, pool({ D1: 30, D2: 5, D3: 30 }));
      expect(result.isErr()).toBe(true);
      const error = result.isErr() ? result.error : null;
      expect(error).toBeInstanceOf(InsufficientQuestionsError);
      expect(error?.code).toBe('INSUFFICIENT_DOMAIN_QUESTIONS');
      expect((error as InsufficientQuestionsError).shortages).toEqual([{ domainId: 'D2', domainName: 'Segundo', quota: 8, available: 5, missing: 3 }]);
    });

    it('lists EVERY domain that falls short, in the order of the profile, each with its own shortage', () => {
      const result = draw(25, pool({ D1: 2, D2: 30, D3: 0 }));
      const shortages = (result.isErr() ? result.error : null) as InsufficientQuestionsError;
      expect(shortages.shortages.map((s) => [s.domainId, s.missing])).toEqual([['D1', 6], ['D3', 9]]);
      expect(shortages.message).toContain('D1');
      expect(shortages.message).toContain('D3');
    });

    it('never completes the missing questions with another domain, even if the pool is large enough overall', () => {
      expect(draw(25, pool({ D1: 100, D2: 100, D3: 8 })).isErr()).toBe(true);
    });

    it('counts the TOTAL of the domain (seen or not): not enough unseen questions is not a refusal', () => {
      const candidates = pool({ D1: 8, D2: 8, D3: 9 });
      expect(draw(25, candidates, candidates.map((c) => c.id)).isOk()).toBe(true);
    });

    it('treats an exact quota as enough', () => {
      expect(draw(25, pool({ D1: 8, D2: 8, D3: 9 })).isOk()).toBe(true);
    });

    it('ignores questions of a domain that is not in the profile and counts duplicated ids once', () => {
      const candidates = [...pool({ D1: 8, D2: 8, D3: 8 }), ...pool({ D9: 50 }), { id: 'D3-0', domainId: 'D3' }];
      const result = draw(25, candidates);
      expect(result.isErr()).toBe(true);
      expect(((result.isErr() ? result.error : null) as InsufficientQuestionsError).shortages.map((s) => [s.domainId, s.missing])).toEqual([['D3', 1]]);
    });
  });

  it('refuses a size that the profile does not offer, before looking at the pool', () => {
    const result = draw(30, pool({ D1: 50, D2: 50, D3: 50 }));
    expect(result.isErr() && result.error.code).toBe('SIZE_NOT_OFFERED');
  });

  it('never calls the random source out of range (a value like 0.999999 still picks a valid index)', () => {
    const edge = { next: () => 0.9999999 };
    const ids = drawExamQuestionIds(profile(), 10, pool({ D1: 5, D2: 5, D3: 5 }), new Set(), edge).getOrThrow();
    expect(new Set(ids).size).toBe(10);
  });
});
