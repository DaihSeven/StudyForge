import { profileProps, questionProps } from '../testing/fixtures';
import { checkDomainAvailability, checkExamComposition } from './exam-composition';
import { ExamProfile } from './exam-profile';
import { ExamQuestion } from './exam-question';
import { computeDomainQuotas } from './exam-quotas';

const profile = ExamProfile.create(profileProps()).getOrThrow();
const make = (id: string, domainId: string) => ExamQuestion.create(questionProps({ id, domainId }), profile).getOrThrow();
const build = (counts: Record<string, number>) =>
  Object.entries(counts).flatMap(([domainId, count]) => Array.from({ length: count }, (_, i) => make(`${domainId}-${i}`, domainId)));
const code = (result: { isErr(): boolean; error?: { code: string } }) => (result.isErr() ? result.error?.code : 'OK');

describe('checkExamComposition', () => {
  it('accepts a general exam of 25 with the quotas 10/7/5/3', () => {
    expect(checkExamComposition(profile, build({ D1: 10, D2: 7, D3: 5, D4: 3 }), 'GENERAL').isOk()).toBe(true);
  });
  it('rejects a general exam with a size the profile does not offer', () => {
    expect(code(checkExamComposition(profile, build({ D1: 8, D2: 6, D3: 4, D4: 2 }), 'GENERAL'))).toBe('SIZE_NOT_OFFERED');
  });
  it('rejects a general exam when a domain is off its quota', () => {
    const result = checkExamComposition(profile, build({ D1: 11, D2: 6, D3: 5, D4: 3 }), 'GENERAL');
    expect(code(result)).toBe('DOMAIN_QUOTA_MISMATCH');
  });
  it('rejects repeated question ids', () => {
    const questions = build({ D1: 10, D2: 7, D3: 5, D4: 3 });
    expect(code(checkExamComposition(profile, [...questions.slice(0, 24), questions[0]], 'GENERAL'))).toBe('DUPLICATE_QUESTION_ID');
  });
  it('rejects an empty exam', () => {
    expect(code(checkExamComposition(profile, [], 'MENTOR'))).toBe('EMPTY_EXAM');
  });
  it('accepts a mentor exam of any size up to the real total, without quotas', () => {
    expect(checkExamComposition(profile, build({ D1: 3 }), 'MENTOR').isOk()).toBe(true);
    expect(checkExamComposition(profile, build({ D1: 25 }), 'MENTOR').isOk()).toBe(true);
  });
  it('rejects a mentor exam above the real exam total', () => {
    expect(code(checkExamComposition(profile, build({ D1: 26 }), 'MENTOR'))).toBe('SIZE_ABOVE_EXAM_TOTAL');
  });
});

describe('checkDomainAvailability — banco insuficiente', () => {
  const quotas = computeDomainQuotas(profile.props.domains.map((d) => ({ id: d.id, weightPercent: d.weightPercent })), 25).getOrThrow();
  it('accepts when every domain has at least its quota', () => {
    expect(checkDomainAvailability(quotas, { D1: 30, D2: 20, D3: 15, D4: 9 }).isOk()).toBe(true);
  });
  it('refuses saying which domain is short and by how much, never completing with another domain', () => {
    const result = checkDomainAvailability(quotas, { D1: 100, D2: 100, D3: 3, D4: 100 });
    expect(result.isErr()).toBe(true);
    if (result.isErr()) {
      expect(result.error.code).toBe('INSUFFICIENT_DOMAIN_QUESTIONS');
      expect(result.error.details).toMatchObject({ domainId: 'D3', quota: 5, available: 3, missing: 2 });
    }
  });
  it('treats a domain absent from the bank as zero available', () => {
    const result = checkDomainAvailability(quotas, { D1: 10, D2: 7, D3: 5 });
    expect(result.isErr() && result.error.details).toMatchObject({ domainId: 'D4', available: 0, missing: 3 });
  });
});
