import { ExamQuestionSchema } from '@studyforge/shared/contracts';
import { ExamProfile, GuideRouter } from '@studyforge/quiz/domain';
import { FakeBank, makeProfile, makeRouter } from '../../testing/support';
import { LoadQuestionBankUseCase } from './load-question-bank.use-case';

/** Questão FICTÍCIA no formato do contrato ExamQuestion (campo `type` = formato). */
const raw = (id: string, overrides: Record<string, unknown> = {}) => ({
  id,
  certificationCode: 'FIC-01',
  domainId: 'D1',
  type: { alternatives: 3, correct: 1 },
  statement: `Enunciado de ${id}?`,
  alternatives: [
    { letter: 'A', text: 'Texto A', isCorrect: true },
    { letter: 'B', text: 'Texto B', isCorrect: false },
    { letter: 'C', text: 'Texto C', isCorrect: false },
  ],
  explanation: `Explicação de ${id}.`,
  ...overrides,
});
const setup = (router: GuideRouter = makeRouter()) => {
  const bank = new FakeBank();
  return { bank, useCase: new LoadQuestionBankUseCase(router, bank) };
};
const rejectedCodes = (report: { rejected: readonly { code: string }[] }) => report.rejected.map((r) => r.code);

describe('LoadQuestionBankUseCase', () => {
  describe('valid questions', () => {
    it('with apply, saves them in the bank with the guide version they were validated against', async () => {
      const { useCase, bank } = setup();
      const report = await useCase.execute({ questions: [raw('q1'), raw('q2', { domainId: 'D2' })], apply: true });
      expect(report).toMatchObject({ applied: true, total: 2, accepted: 2, created: 2, updated: 0, unchanged: 0, rejected: [] });
      expect(bank.items.size).toBe(2);
      expect(bank.items.get('q1')?.guideVersion).toBe('ficticia-1');
      expect(bank.items.get('q1')?.props).toMatchObject({ certificationCode: 'FIC-01', domainId: 'D1', format: { alternatives: 3, correct: 1 }, explanation: 'Explicação de q1.' });
    });

    it('by default (dry-run) validates and reports, but saves NOTHING', async () => {
      const { useCase, bank } = setup();
      const report = await useCase.execute({ questions: [raw('q1')], apply: false });
      expect(report).toMatchObject({ applied: false, accepted: 1, created: 1 });
      expect(bank.items.size).toBe(0);
      expect(bank.saves).toBe(0);
    });

    it('keeps the alternatives in the original order and the format of the profile (4/2)', async () => {
      const { useCase, bank } = setup();
      const multiple = raw('m1', {
        type: { alternatives: 4, correct: 2 },
        alternatives: ['A', 'B', 'C', 'D'].map((letter) => ({ letter, text: `T${letter}`, isCorrect: letter === 'B' || letter === 'D' })),
      });
      await useCase.execute({ questions: [multiple], apply: true });
      expect(bank.items.get('m1')?.props.alternatives.map((a) => a.letter)).toEqual(['A', 'B', 'C', 'D']);
    });

    it('an empty list is a valid, empty run', async () => {
      const { useCase } = setup();
      expect(await useCase.execute({ questions: [], apply: true })).toMatchObject({ total: 0, accepted: 0, rejected: [] });
    });

    it('routes each question by its own certification code (two guides in one file)', async () => {
      const first = makeProfile();
      const second = ExamProfile.create({ ...first.props, certification: { provider: 'Exemplo', name: 'Outra', code: 'FIC-02' }, guideVersion: 'ficticia-9' }).getOrThrow();
      const router = GuideRouter.create([
        { fileName: 'exemplo-fic-01.md', profile: first },
        { fileName: 'exemplo-fic-02.md', profile: second },
      ]).getOrThrow();
      const { useCase, bank } = setup(router);
      await useCase.execute({ questions: [raw('a'), raw('b', { certificationCode: 'FIC-02' })], apply: true });
      expect(bank.items.get('a')?.guideVersion).toBe('ficticia-1');
      expect(bank.items.get('b')?.guideVersion).toBe('ficticia-9');
    });
  });

  describe('invalid questions do not block the valid ones; each comes back with its position and reason', () => {
    it('a mixed batch saves the valid ones and lists the rejected', async () => {
      const { useCase, bank } = setup();
      const report = await useCase.execute({
        questions: [raw('ok-1'), raw('bad-domain', { domainId: 'D9' }), raw('ok-2'), raw('no-explanation', { explanation: '' })],
        apply: true,
      });
      expect(report).toMatchObject({ total: 4, accepted: 2, created: 2 });
      expect([...bank.items.keys()].sort()).toEqual(['ok-1', 'ok-2']);
      expect(report.rejected.map((r) => [r.position, r.questionId, r.code])).toEqual([
        [2, 'bad-domain', 'UNKNOWN_DOMAIN'],
        [4, 'no-explanation', 'INVALID_STRUCTURE'],
      ]);
      expect(report.rejected[0].message).toContain('D9');
    });

    it.each([
      ['a domain that does not exist in the guide', { domainId: 'D9' }, 'UNKNOWN_DOMAIN'],
      ['a format the profile does not offer', { type: { alternatives: 5, correct: 1 } }, 'FORMAT_NOT_IN_PROFILE'],
      ['letters out of order', { alternatives: [{ letter: 'B', text: 'x', isCorrect: true }, { letter: 'A', text: 'y', isCorrect: false }, { letter: 'C', text: 'z', isCorrect: false }] }, 'INVALID_ALTERNATIVE_LETTERS'],
      ['one correct alternative too many', { alternatives: [{ letter: 'A', text: 'x', isCorrect: true }, { letter: 'B', text: 'y', isCorrect: true }, { letter: 'C', text: 'z', isCorrect: false }] }, 'INVALID_CORRECT_COUNT'],
      ['a wrong number of alternatives', { alternatives: [{ letter: 'A', text: 'x', isCorrect: true }, { letter: 'B', text: 'y', isCorrect: false }] }, 'INVALID_ALTERNATIVE_COUNT'],
      ['no explanation (field missing)', { explanation: undefined }, 'INVALID_STRUCTURE'],
      ['a blank explanation', { explanation: '   ' }, 'INVALID_STRUCTURE'],
      ['a blank statement', { statement: ' ' }, 'INVALID_STRUCTURE'],
      ['a certification with no guide', { certificationCode: 'NAO-EXISTE' }, 'CERTIFICATION_NOT_FOUND'],
      ['a blank certification code', { certificationCode: ' ' }, 'INVALID_STRUCTURE'],
    ])('rejects a question with %s', async (_name, overrides, code) => {
      const { useCase, bank } = setup();
      const report = await useCase.execute({ questions: [raw('q1', overrides)], apply: true });
      expect(rejectedCodes(report)).toEqual([code]);
      expect(report.accepted).toBe(0);
      expect(bank.items.size).toBe(0);
    });

    it.each([[null], ['texto'], [42], [[]]])('rejects an item that is not an object (%p) without crashing, with no id', async (item) => {
      const { useCase } = setup();
      const report = await useCase.execute({ questions: [item], apply: true });
      expect(report.rejected).toEqual([expect.objectContaining({ position: 1, questionId: null, code: 'INVALID_STRUCTURE' })]);
    });

    it('rejects the second question that repeats an id inside the same file, keeping the first', async () => {
      const { useCase, bank } = setup();
      const report = await useCase.execute({ questions: [raw('dup'), raw('dup', { statement: 'Outro enunciado?' })], apply: true });
      expect(rejectedCodes(report)).toEqual(['DUPLICATE_QUESTION_ID']);
      expect(report.rejected[0].position).toBe(2);
      expect(bank.items.get('dup')?.props.statement).toBe('Enunciado de dup?');
    });

    it('every accepted question also passes the contract (what the file may contain is the ExamQuestion contract)', () => {
      expect(ExamQuestionSchema.safeParse(raw('q1')).success).toBe(true);
    });
  });

  describe('loading the same id again', () => {
    it('identical content is "unchanged" and is not written again', async () => {
      const { useCase, bank } = setup();
      await useCase.execute({ questions: [raw('q1')], apply: true });
      const report = await useCase.execute({ questions: [raw('q1')], apply: true });
      expect(report).toMatchObject({ created: 0, updated: 0, unchanged: 1 });
      expect(bank.saves).toBe(1);
    });

    it('different content updates the question (the admin edited it)', async () => {
      const { useCase, bank } = setup();
      await useCase.execute({ questions: [raw('q1')], apply: true });
      const report = await useCase.execute({ questions: [raw('q1', { explanation: 'Explicação nova.' })], apply: true });
      expect(report).toMatchObject({ created: 0, updated: 1, unchanged: 0 });
      expect(bank.items.get('q1')?.props.explanation).toBe('Explicação nova.');
    });

    it('a change in the guide version also counts as an update', async () => {
      const { useCase, bank } = setup();
      await useCase.execute({ questions: [raw('q1')], apply: true });
      const newer = ExamProfile.create({ ...makeProfile().props, guideVersion: 'ficticia-2' }).getOrThrow();
      const report = await new LoadQuestionBankUseCase(makeRouter(newer), bank).execute({ questions: [raw('q1')], apply: true });
      expect(report.updated).toBe(1);
      expect(bank.items.get('q1')?.guideVersion).toBe('ficticia-2');
    });

    it('in dry-run it still tells what would be created, updated or unchanged, without writing', async () => {
      const { useCase, bank } = setup();
      await useCase.execute({ questions: [raw('same'), raw('edit')], apply: true });
      const report = await useCase.execute({ questions: [raw('same'), raw('edit', { statement: 'Mudou?' }), raw('new')], apply: false });
      expect(report).toMatchObject({ applied: false, created: 1, updated: 1, unchanged: 1 });
      expect(bank.items.get('edit')?.props.statement).toBe('Enunciado de edit?');
      expect(bank.items.has('new')).toBe(false);
    });
  });

  it('does not touch the bank when nothing is accepted', async () => {
    const { useCase, bank } = setup();
    await useCase.execute({ questions: [raw('q1', { domainId: 'D9' })], apply: true });
    expect(bank.saves).toBe(0);
  });
});
