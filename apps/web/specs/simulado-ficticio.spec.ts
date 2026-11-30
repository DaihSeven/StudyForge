import { ExamProfileSchema, ExamQuestionSchema } from '@studyforge/shared/contracts';
import fixtureJson from '../src/lib/fixtures/simulado-ficticio.json';
import { parseSimuladoFixture, simuladoFixture, type RawSimuladoFixture } from '../src/lib/simulado-fixture';

const raw = fixtureJson as unknown as RawSimuladoFixture;
const { profile, questions } = simuladoFixture;
const LETTERS = ['A', 'B', 'C', 'D', 'E'];
const clone = () => JSON.parse(JSON.stringify(fixtureJson)) as { profile: Record<string, any>; questions: Record<string, any>[] } & RawSimuladoFixture;

describe('fixture do simulado fictício — estrutura (validada pelos contratos Zod)', () => {
  it('is marked as fictitious, with a visible notice', () => {
    expect(simuladoFixture.fictitious).toBe(true);
    expect(simuladoFixture.notice).toContain('FICTÍCIO');
    expect(profile.certification.provider).toBe('Exemplo');
  });

  it('has a profile that passes ExamProfileSchema', () => {
    expect(ExamProfileSchema.safeParse(raw.profile).success).toBe(true);
  });

  it('has every question passing ExamQuestionSchema, explanation included', () => {
    expect(raw.questions).toHaveLength(25);
    for (const question of raw.questions) {
      expect(ExamQuestionSchema.safeParse(question).success).toBe(true);
    }
  });

  it('has a profile with guide version, domain descriptions and exam sizes', () => {
    expect(profile.guideVersion).toBe('ficticia-1');
    expect(profile.domains.every((domain) => domain.description.trim() !== '')).toBe(true);
    expect(profile.examSizes).toEqual([25]);
  });

  it('declares the question types of the profile: 4 alternatives with 1 correct, and 5 with 2', () => {
    expect(profile.questionTypes).toEqual([
      { alternatives: 4, correct: 1 },
      { alternatives: 5, correct: 2 },
    ]);
  });

  it('does not keep the old selectCount nor profileVersion', () => {
    expect(JSON.stringify(fixtureJson)).not.toContain('selectCount');
    expect(JSON.stringify(fixtureJson)).not.toContain('profileVersion');
  });
});

describe('carregador do fixture — valida estrutura ao carregar', () => {
  it('returns the data of the committed JSON', () => {
    expect(parseSimuladoFixture(raw)).toEqual(raw);
  });

  it('throws when a question has no explanation', () => {
    const broken = clone();
    delete broken.questions[3].explanation;
    expect(() => parseSimuladoFixture(broken)).toThrow();
  });

  it('throws when the profile is structurally invalid (weightPercent out of 0..100)', () => {
    const broken = clone();
    broken.profile.domains[0].weightPercent = 150;
    expect(() => parseSimuladoFixture(broken)).toThrow();
  });

  it('does not check domain rules at load time: weights that do not add up to 100 still load', () => {
    const odd = clone();
    odd.profile.domains[0].weightPercent = 10;
    expect(() => parseSimuladoFixture(odd)).not.toThrow();
  });
});

// Regras de DOMÍNIO: ficam como testes do fixture até a Fatia 3, quando vão para quiz/domain.
describe('fixture do simulado fictício — regras de domínio', () => {
  it('has 25 questions with unique ids, and 25 is one of the exam sizes', () => {
    expect(questions).toHaveLength(25);
    expect(new Set(questions.map((q) => q.id)).size).toBe(25);
    expect(profile.examSizes).toContain(questions.length);
    expect(profile.totalQuestions).toBe(25);
    for (const size of profile.examSizes) {
      expect(size).toBeLessThanOrEqual(profile.totalQuestions);
    }
  });

  it('has a passing score between 1 and 100, and a positive duration', () => {
    expect(profile.passingScorePercent).toBeGreaterThanOrEqual(1);
    expect(profile.passingScorePercent).toBeLessThanOrEqual(100);
    expect(profile.durationMinutes).toBe(30);
  });

  it('has unique domain ids and weights that add up to exactly 100', () => {
    expect(new Set(profile.domains.map((d) => d.id)).size).toBe(profile.domains.length);
    expect(profile.domains.reduce((sum, d) => sum + d.weightPercent, 0)).toBe(100);
  });

  it('gives every domain exactly its quota of questions (weight x size / 100, no fractions)', () => {
    expect(profile.domains).toHaveLength(4);
    for (const domain of profile.domains) {
      const count = questions.filter((q) => q.domainId === domain.id).length;
      expect(count * 100).toBe(domain.weightPercent * questions.length);
    }
    expect(profile.domains.map((d) => questions.filter((q) => q.domainId === d.id).length)).toEqual([10, 7, 5, 3]);
  });

  it('points every question to an existing domain and to the certification of the profile', () => {
    const ids = new Set(profile.domains.map((d) => d.id));
    for (const question of questions) {
      expect(ids.has(question.domainId)).toBe(true);
      expect(question.certificationCode).toBe(profile.certification.code);
    }
  });

  it('matches every question to a type of the profile', () => {
    for (const question of questions) {
      expect(profile.questionTypes).toContainEqual(question.type);
    }
  });

  it('has as many alternatives as type.alternatives and as many correct ones as type.correct', () => {
    for (const question of questions) {
      expect(question.alternatives).toHaveLength(question.type.alternatives);
      expect(question.alternatives.filter((a) => a.isCorrect)).toHaveLength(question.type.correct);
    }
  });

  it('lists the alternatives in the original order, A to D or A to E, with no repeated letter', () => {
    for (const question of questions) {
      expect(question.alternatives.map((a) => a.letter)).toEqual(LETTERS.slice(0, question.alternatives.length));
    }
  });

  it('uses both formats: 20 questions with 1 correct and 5 with 2 correct', () => {
    expect(questions.filter((q) => q.type.correct === 1)).toHaveLength(20);
    expect(questions.filter((q) => q.type.correct === 2)).toHaveLength(5);
  });
});
