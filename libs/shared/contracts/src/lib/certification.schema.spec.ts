import { CertificationSummarySchema } from './certification.schema';

const summary = { code: 'FIC-01', provider: 'Exemplo', name: 'Certificação Fictícia', guideVersion: 'ficticia-1' };
const ok = (value: unknown) => CertificationSummarySchema.safeParse(value).success;

describe('CertificationSummarySchema — item da lista de certificações', () => {
  it('accepts a summary and returns it unchanged', () => {
    expect(CertificationSummarySchema.parse(summary)).toEqual(summary);
  });
  it.each(['code', 'provider', 'name', 'guideVersion'])('requires %s', (key) => {
    const copy: Record<string, unknown> = { ...summary };
    delete copy[key];
    expect(ok(copy)).toBe(false);
  });
  it('rejects blank texts', () => {
    expect(ok({ ...summary, code: ' ' })).toBe(false);
    expect(ok({ ...summary, name: '' })).toBe(false);
  });
  it('does not carry domains, weights or file names: it is only a summary', () => {
    const parsed = CertificationSummarySchema.parse({ ...summary, domains: [], fileName: 'exemplo-fic-01.md' }) as Record<string, unknown>;
    expect(parsed['domains']).toBeUndefined();
    expect(parsed['fileName']).toBeUndefined();
  });
});
