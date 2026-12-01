import { profileProps } from '../testing/fixtures';
import { ExamProfile } from './exam-profile';
import type { InvalidExamCode } from './invalid-exam.error';

const rejects = (overrides: Parameters<typeof profileProps>[0], code: InvalidExamCode) => {
  const result = ExamProfile.create(profileProps(overrides));
  expect(result.isErr()).toBe(true);
  if (result.isErr()) {
    expect(result.error.code).toBe(code);
  }
};

const domains = (weights: number[]) => weights.map((weightPercent, index) => ({ id: `D${index + 1}`, name: `N${index + 1}`, description: 'd', weightPercent }));

describe('ExamProfile', () => {
  it('accepts a valid profile and exposes its data', () => {
    const result = ExamProfile.create(profileProps());
    expect(result.isOk()).toBe(true);
    const profile = result.getOrThrow();
    expect(profile.props.certification.code).toBe('FIC-01');
    expect(profile.props.totalQuestions).toBe(25);
  });

  describe('pesos dos domínios', () => {
    it.each([[99], [101]])('rejects weights that add up to %i', (sum) => {
      rejects({ domains: domains([sum - 60, 30, 30]) }, 'INVALID_WEIGHTS_SUM');
    });
    it('accepts weights that add up to exactly 100, in any split', () => {
      expect(ExamProfile.create(profileProps({ domains: domains([100]) })).isOk()).toBe(true);
      expect(ExamProfile.create(profileProps({ domains: domains([33, 33, 34]) })).isOk()).toBe(true);
    });
    it('rejects a repeated domain id', () => {
      rejects({ domains: [{ id: 'D1', name: 'a', description: 'd', weightPercent: 50 }, { id: 'D1', name: 'b', description: 'd', weightPercent: 50 }] }, 'DUPLICATE_DOMAIN_ID');
    });
    it('rejects a weight outside 0..100 or fractional', () => {
      rejects({ domains: domains([-10, 110]) }, 'INVALID_DOMAIN_WEIGHT');
      rejects({ domains: domains([50.5, 49.5]) }, 'INVALID_DOMAIN_WEIGHT');
    });
    it('rejects a profile without domains', () => {
      rejects({ domains: [] }, 'NO_DOMAINS');
    });
    it('rejects a blank domain id, name or description', () => {
      rejects({ domains: [{ id: ' ', name: 'a', description: 'd', weightPercent: 100 }] }, 'EMPTY_TEXT');
      rejects({ domains: [{ id: 'D1', name: '', description: 'd', weightPercent: 100 }] }, 'EMPTY_TEXT');
      rejects({ domains: [{ id: 'D1', name: 'a', description: '  ', weightPercent: 100 }] }, 'EMPTY_TEXT');
    });
  });

  describe('tamanhos e total', () => {
    it('rejects an exam size above the real exam total', () => {
      rejects({ totalQuestions: 25, examSizes: [25, 65] }, 'INVALID_EXAM_SIZE');
    });
    it('rejects empty examSizes, zero, negative and fractional sizes', () => {
      rejects({ examSizes: [] }, 'INVALID_EXAM_SIZE');
      rejects({ examSizes: [0] }, 'INVALID_EXAM_SIZE');
      rejects({ examSizes: [-5] }, 'INVALID_EXAM_SIZE');
      rejects({ examSizes: [2.5] }, 'INVALID_EXAM_SIZE');
    });
    it('accepts several sizes up to the total (25 and 65 of 65)', () => {
      expect(ExamProfile.create(profileProps({ totalQuestions: 65, examSizes: [25, 65] })).isOk()).toBe(true);
    });
    it('rejects a total below 1 or fractional', () => {
      rejects({ totalQuestions: 0 }, 'INVALID_TOTAL_QUESTIONS');
      rejects({ totalQuestions: 25.5 }, 'INVALID_TOTAL_QUESTIONS');
    });
  });

  describe('nota de corte e duração', () => {
    it.each([[0], [101], [-1], [70.5]])('rejects a passing score of %s', (passingScorePercent) => {
      rejects({ passingScorePercent }, 'INVALID_PASSING_SCORE');
    });
    it.each([[1], [100]])('accepts a passing score of %i (limits)', (passingScorePercent) => {
      expect(ExamProfile.create(profileProps({ passingScorePercent })).isOk()).toBe(true);
    });
    it.each([[0], [-30], [1.5]])('rejects a duration of %s minutes', (durationMinutes) => {
      rejects({ durationMinutes }, 'INVALID_DURATION');
    });
  });

  describe('formatos de questão (configuração do perfil, nada fixo)', () => {
    it('rejects a profile without question formats', () => {
      rejects({ questionTypes: [] }, 'NO_QUESTION_FORMATS');
    });
    it('rejects a repeated format', () => {
      rejects({ questionTypes: [{ alternatives: 4, correct: 1 }, { alternatives: 4, correct: 1 }] }, 'DUPLICATE_QUESTION_FORMAT');
    });
    it.each([
      [{ alternatives: 1, correct: 1 }],
      [{ alternatives: 4, correct: 0 }],
      [{ alternatives: 4, correct: 4 }],
      [{ alternatives: 27, correct: 1 }],
      [{ alternatives: 4.5, correct: 1 }],
    ])('rejects the invalid format %j', (format) => {
      rejects({ questionTypes: [format] }, 'INVALID_QUESTION_FORMAT');
    });
    it('accepts 3 alternatives with 1 correct and 6 with 3 (proves nothing is fixed at 4/1 and 5/2)', () => {
      const result = ExamProfile.create(profileProps({ questionTypes: [{ alternatives: 3, correct: 1 }, { alternatives: 6, correct: 3 }] }));
      expect(result.isOk()).toBe(true);
    });
  });

  it('rejects a blank certification field or guide version', () => {
    rejects({ certification: { provider: ' ', name: 'n', code: 'c' } }, 'EMPTY_TEXT');
    rejects({ certification: { provider: 'p', name: '', code: 'c' } }, 'EMPTY_TEXT');
    rejects({ certification: { provider: 'p', name: 'n', code: '' } }, 'EMPTY_TEXT');
    rejects({ guideVersion: '  ' }, 'EMPTY_TEXT');
  });

  describe('pontuação oficial de aprovação (texto livre, opcional)', () => {
    it('keeps the official passing score text next to the passing score percent', () => {
      const profile = ExamProfile.create(profileProps({ officialPassingScore: '700 de 1.000' })).getOrThrow();
      expect(profile.props.officialPassingScore).toBe('700 de 1.000');
      expect(profile.props.passingScorePercent).toBe(70);
    });
    it('is optional: a profile without it is valid', () => {
      expect(ExamProfile.create(profileProps()).getOrThrow().props.officialPassingScore).toBeUndefined();
    });
    it.each([[''], ['   ']])('rejects a blank official passing score (%j)', (officialPassingScore) => {
      rejects({ officialPassingScore }, 'EMPTY_TEXT');
    });
  });

  it('does not throw on invalid input: it returns an Err', () => {
    expect(() => ExamProfile.create(profileProps({ domains: [] }))).not.toThrow();
  });
});

describe('ExamProfile.offersSize', () => {
  const profile = ExamProfile.create(profileProps({ examSizes: [10, 25] })).getOrThrow();
  it('is true only for the sizes listed in the profile', () => {
    expect(profile.offersSize(10)).toBe(true);
    expect(profile.offersSize(25)).toBe(true);
    expect(profile.offersSize(11)).toBe(false);
    expect(profile.offersSize(0)).toBe(false);
  });
});
