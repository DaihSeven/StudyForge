import { ExamAttemptViewSchema } from '@studyforge/shared/contracts';
import { ExamProfile, type ExamAttempt } from '@studyforge/quiz/domain';
import type { BankQuestion } from '../ports/question-bank.port';
import { FakeBank, FakeClock, FakeIds, FakeSeen, FakeStudent, InMemoryAttempts, makeBankQuestions, makeProfile, makeRouter, seededRandom, T0 } from '../../testing/support';
import { shortagesOf, StartGeneralExamUseCase } from './start-general-exam.use-case';

/** Perfil FICTÍCIO: FIC-01, tamanho 4, dois domínios de 50% (cota 2 e 2). */
function setup(perDomain: Record<string, number> = { D1: 6, D2: 6 }, seed = 3) {
  const profile = makeProfile();
  const bank = new FakeBank(makeBankQuestions(profile, perDomain));
  const seen = new FakeSeen();
  const repository = new InMemoryAttempts();
  const student = new FakeStudent();
  const useCase = new StartGeneralExamUseCase(makeRouter(profile), bank, seen, repository, new FakeIds(), new FakeClock(), student, seededRandom(seed));
  return { profile, bank, seen, repository, student, useCase };
}
const request = (overrides = {}) => ({ certificationCode: 'FIC-01', size: 4, mode: 'STUDY' as const, ...overrides });
const domainsOf = (ids: readonly string[]) => ids.map((id) => id.split('-')[0]).sort();

describe('StartGeneralExamUseCase', () => {
  it('draws the questions from the bank by quota and starts a general attempt whose view passes the contract', async () => {
    const { useCase, repository } = setup();
    const view = (await useCase.execute(request())).getOrThrow();
    expect(ExamAttemptViewSchema.safeParse(view).success).toBe(true);
    expect(domainsOf(view.questions.map((q) => q.id))).toEqual(['D1', 'D1', 'D2', 'D2']);
    expect(view).toMatchObject({ mode: 'STUDY', guideVersion: 'ficticia-1', durationMinutes: 10, certification: { code: 'FIC-01' } });
    expect(view.progress).toMatchObject({ status: 'ANSWERING', serverNow: T0 });
    const saved = repository.items.get(view.attemptId);
    expect(saved?.state.owner).toMatchObject({ kind: 'GENERAL' });
    expect(saved?.state.owner).not.toHaveProperty('organizationId');
  });

  it('works in exam mode, with a deadline', async () => {
    const { useCase } = setup();
    const view = (await useCase.execute(request({ mode: 'EXAM' }))).getOrThrow();
    expect(view.progress.deadlineAt).not.toBeNull();
  });

  it('finds the certification in another case', async () => {
    const { useCase } = setup();
    expect((await useCase.execute(request({ certificationCode: ' fic-01 ' }))).isOk()).toBe(true);
  });

  it('NEVER puts isCorrect or an explanation in the view', async () => {
    const { useCase } = setup();
    const json = JSON.stringify((await useCase.execute(request())).getOrThrow());
    expect(json).not.toContain('isCorrect');
    expect(json).not.toContain('explanation');
    expect(json).not.toContain('EXPLICACAO-SECRETA');
  });

  it('refuses a certification with no guide, without touching the bank or saving anything', async () => {
    const { useCase, repository } = setup();
    const result = await useCase.execute(request({ certificationCode: 'NAO-EXISTE' }));
    expect(result.isErr() && result.error.code).toBe('CERTIFICATION_NOT_FOUND');
    expect(repository.items.size).toBe(0);
  });

  it('refuses a size that the profile does not offer, before reading the bank', async () => {
    const { useCase, bank, repository } = setup();
    const spy = jest.spyOn(bank, 'listApprovedCandidates');
    const result = await useCase.execute(request({ size: 3 }));
    expect(result.isErr() && result.error.code).toBe('SIZE_NOT_OFFERED');
    expect(spy).not.toHaveBeenCalled();
    expect(repository.items.size).toBe(0);
  });

  describe('bank without enough questions', () => {
    it('refuses with INSUFFICIENT_DOMAIN_QUESTIONS, lists every domain that falls short and saves no attempt', async () => {
      const { useCase, repository } = setup({ D1: 1, D2: 0 });
      const result = await useCase.execute(request());
      expect(result.isErr() && result.error.code).toBe('INSUFFICIENT_DOMAIN_QUESTIONS');
      const shortages = result.isErr() ? shortagesOf(result.error) : null;
      expect(shortages).toEqual([
        { domainId: 'D1', domainName: 'Domínio 1', quota: 2, available: 1, missing: 1 },
        { domainId: 'D2', domainName: 'Domínio 2', quota: 2, available: 0, missing: 2 },
      ]);
      expect(repository.items.size).toBe(0);
    });

    it('never completes a domain with questions of another one', async () => {
      const result = await setup({ D1: 50, D2: 1 }).useCase.execute(request());
      expect(result.isErr() && result.error.code).toBe('INSUFFICIENT_DOMAIN_QUESTIONS');
    });

    it('an empty bank refuses too', async () => {
      expect((await setup({}).useCase.execute(request())).isErr()).toBe(true);
    });

    it('shortagesOf is null for any other error', async () => {
      const result = await setup().useCase.execute(request({ size: 3 }));
      expect(result.isErr() && shortagesOf(result.error)).toBeNull();
    });
  });

  describe('questions the student has not seen', () => {
    it('prefers the unseen ones of the same domain', async () => {
      const { useCase, seen } = setup({ D1: 6, D2: 6 });
      seen.byStudent.set('student-1', new Set(['D1-0', 'D1-1', 'D1-2', 'D1-3', 'D2-0', 'D2-1', 'D2-2', 'D2-3']));
      const ids = (await useCase.execute(request())).getOrThrow().questions.map((q) => q.id);
      expect(ids.sort()).toEqual(['D1-4', 'D1-5', 'D2-4', 'D2-5']);
    });

    it('does not refuse when everything was seen', async () => {
      const { useCase, seen } = setup({ D1: 3, D2: 3 });
      seen.byStudent.set('student-1', new Set(['D1-0', 'D1-1', 'D1-2', 'D2-0', 'D2-1', 'D2-2']));
      expect((await useCase.execute(request())).isOk()).toBe(true);
    });

    it("another student's history does not count", async () => {
      const { useCase, seen } = setup({ D1: 2, D2: 2 });
      seen.byStudent.set('outro-aluno', new Set(['D1-0']));
      expect((await useCase.execute(request())).getOrThrow().questions).toHaveLength(4);
    });

    it('the attempt it creates makes those questions "seen" for the next one (through the repository)', async () => {
      const { useCase, repository, student } = setup({ D1: 6, D2: 6 }, 5);
      const first = (await useCase.execute(request())).getOrThrow().questions.map((q) => q.id);
      const seenByAttempts = (await repository.listByStudent(student.id)).flatMap((attempt) => attempt.state.questions.map((q) => q.props.id));
      expect(seenByAttempts.sort()).toEqual([...first].sort());
    });
  });

  describe('only the current version of the guide', () => {
    it('ignores bank questions validated against another guide version', async () => {
      const { useCase, bank, profile } = setup({ D1: 2, D2: 2 });
      const old = makeBankQuestions(profile, { D1: 5, D2: 5 }).map((q) => ({ ...q, guideVersion: 'ficticia-0', props: { ...q.props, id: `old-${q.props.id}` } }));
      old.forEach((q) => bank.items.set(q.props.id, q));
      const ids = (await useCase.execute(request())).getOrThrow().questions.map((q) => q.id);
      expect(ids.every((id) => !id.startsWith('old-'))).toBe(true);
    });

    it('refuses when only another version of the guide has questions', async () => {
      const { useCase, bank } = setup({});
      makeBankQuestions(makeProfile(), { D1: 5, D2: 5 }).forEach((q) => bank.items.set(q.props.id, { ...q, guideVersion: 'ficticia-0' }));
      expect((await useCase.execute(request())).isErr()).toBe(true);
    });
  });

  describe('snapshot', () => {
    it('later edits or removals in the bank do not change the attempt that was already started', async () => {
      const { useCase, bank, repository } = setup();
      const view = (await useCase.execute(request())).getOrThrow();
      const first = view.questions[0];
      const stored = bank.items.get(first.id) as BankQuestion;
      bank.items.set(first.id, { ...stored, props: { ...stored.props, statement: 'EDITADO DEPOIS', explanation: 'NOVA EXPLICACAO' } });
      bank.items.delete(view.questions[1].id);
      const attempt = repository.items.get(view.attemptId) as ExamAttempt;
      expect(attempt.state.questions[0].props.statement).toBe(`Enunciado de ${first.id}?`);
      expect(attempt.state.questions[0].props.explanation).toBe(`EXPLICACAO-SECRETA-${first.id}`);
      expect(attempt.state.questions).toHaveLength(4);
    });
  });

  describe('inconsistent bank', () => {
    it('reports a question drawn that disappeared from the bank, saving nothing', async () => {
      const { useCase, bank, repository } = setup();
      jest.spyOn(bank, 'findByIds').mockResolvedValue([]);
      const result = await useCase.execute(request());
      expect(result.isErr() && result.error.code).toBe('UNKNOWN_QUESTION');
      expect(repository.items.size).toBe(0);
    });

    it('rejects a stored question that does not fit the profile (e.g. a format the guide no longer offers)', async () => {
      const { useCase, bank, repository } = setup();
      [...bank.items.values()].forEach((question) => bank.items.set(question.props.id, { ...question, props: { ...question.props, format: { alternatives: 5, correct: 1 } } }));
      const result = await useCase.execute(request());
      expect(result.isErr() && result.error.code).toBe('FORMAT_NOT_IN_PROFILE');
      expect(repository.items.size).toBe(0);
    });
  });

  it('uses the profile of the guide (a profile with another size list changes what is offered)', async () => {
    const base = makeProfile();
    const profile = ExamProfile.create({ ...base.props, examSizes: [2, 4] }).getOrThrow();
    const bank = new FakeBank(makeBankQuestions(profile, { D1: 3, D2: 3 }));
    const useCase = new StartGeneralExamUseCase(makeRouter(profile), bank, new FakeSeen(), new InMemoryAttempts(), new FakeIds(), new FakeClock(), new FakeStudent(), seededRandom(1));
    expect((await useCase.execute(request({ size: 2 }))).getOrThrow().questions).toHaveLength(2);
  });
});
