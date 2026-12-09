/**
 * Suíte de contrato do `ExamAttemptRepository`: roda no repositório em memória (teste unitário) e no Prisma (integração),
 * para os dois provarem o mesmo comportamento. Dados FICTÍCIOS.
 */
import { AttemptAlreadyFinishedError, type ExamAttemptRepository } from '@studyforge/quiz/application';
import { ExamAttempt, type AttemptOwner, type ExamMode } from '@studyforge/quiz/domain';
import { EntityId, OrganizationId } from '@studyforge/shared/domain';
import { fictitiousExam } from './exam-fixtures';

export interface RepositoryUnderTest {
  readonly repository: ExamAttemptRepository;
  /** Uma instância NOVA sobre o mesmo armazenamento, como depois de reiniciar a API. */
  readonly restart: () => ExamAttemptRepository;
  readonly cleanup?: () => Promise<void>;
}

export const T0 = 1_700_000_000_000;

export function newAttempt(id: string, options: { studentId?: string; mode?: ExamMode; organizationId?: string; guideVersion?: string } = {}): ExamAttempt {
  const { profile, questions } = fictitiousExam();
  const studentId = EntityId.create(options.studentId ?? 's1');
  const owner: AttemptOwner = options.organizationId ? { kind: 'MENTOR', studentId, organizationId: OrganizationId.create(options.organizationId) } : { kind: 'GENERAL', studentId };
  return ExamAttempt.start({ id: EntityId.create(id), owner, profile, questions, mode: options.mode ?? 'STUDY', now: T0 }).getOrThrow();
}

/** Estudo: responde e confirma as `count` primeiras questões. */
export function studied(attempt: ExamAttempt, count: number): ExamAttempt {
  let current = attempt;
  for (const question of current.state.questions.slice(0, count)) {
    for (const alternative of question.props.alternatives.filter((candidate) => candidate.isCorrect)) {
      current = current.select(question.props.id, alternative.letter, T0 + 1).getOrThrow();
    }
    current = current.confirm(question.props.id, T0 + 1).getOrThrow();
  }
  return current;
}

export function examAttemptRepositoryContract(label: string, setup: (ids: { prefix: string }) => Promise<RepositoryUnderTest>): void {
  describe(`${label} — contrato do ExamAttemptRepository`, () => {
    const prefix = `ct-${Math.random().toString(36).slice(2, 10)}`;
    const id = (name: string) => `${prefix}-${name}`;
    const student = (name: string) => `${prefix}-student-${name}`;
    let sut: RepositoryUnderTest;

    beforeEach(async () => {
      sut = await setup({ prefix });
    });
    afterEach(async () => {
      await sut.cleanup?.();
    });

    it('saves a general attempt and reads it back identical after a restart, with no organization', async () => {
      const original = newAttempt(id('a1'), { studentId: student('x') });
      await sut.repository.save(original);
      const read = await sut.restart().findById(original.id);
      expect(read?.state).toEqual(original.state);
      expect(read?.state.owner).toEqual({ kind: 'GENERAL', studentId: original.state.owner.studentId });
      expect(read?.state.owner).not.toHaveProperty('organizationId');
    });

    it('keeps the mentor owner with its organizationId (model ready; no mentor exam use case yet)', async () => {
      const original = newAttempt(id('m1'), { studentId: student('x'), organizationId: 'org-1' });
      await sut.repository.save(original);
      const read = await sut.restart().findById(original.id);
      expect(read?.state.owner).toEqual({ kind: 'MENTOR', studentId: original.state.owner.studentId, organizationId: OrganizationId.create('org-1') });
    });

    it('returns null for an unknown id', async () => {
      expect(await sut.repository.findById(EntityId.create(id('nope')))).toBeNull();
    });

    it('keeps the answers and the confirmation order across saves', async () => {
      const first = newAttempt(id('a2'), { studentId: student('x') });
      await sut.repository.save(first);
      const progressed = studied(first, 3);
      await sut.repository.save(progressed);
      const read = await sut.restart().findById(first.id);
      expect(read?.state.confirmed).toEqual(first.state.questions.slice(0, 3).map((question) => question.props.id));
      expect(read?.state.answers).toEqual(progressed.state.answers);
      expect(read?.state).toEqual(progressed.state);
    });

    it('keeps the guide version and the snapshot of the profile and questions the attempt was made with', async () => {
      const original = newAttempt(id('a3'), { studentId: student('x') });
      await sut.repository.save(original);
      const read = await sut.restart().findById(original.id);
      expect(read?.state.guideVersion).toBe('ficticia-1');
      expect(read?.state.profile.props).toEqual(original.state.profile.props);
      expect(read?.state.questions.map((question) => question.props)).toEqual(original.state.questions.map((question) => question.props));
    });

    it('keeps the deadline of the exam mode and the finish data', async () => {
      const exam = newAttempt(id('a4'), { studentId: student('x'), mode: 'EXAM' });
      await sut.repository.save(exam);
      const finished = exam.finish(T0 + 5_000).getOrThrow();
      await sut.repository.save(finished);
      const read = await sut.restart().findById(exam.id);
      expect(read?.state.deadlineAt).toBe(exam.state.deadlineAt);
      expect(read?.state).toMatchObject({ finishedAt: T0 + 5_000, finishedBy: 'USER' });
      expect(read?.isFinished).toBe(true);
    });

    it('lists only the attempts of the given student', async () => {
      const mine = newAttempt(id('l1'), { studentId: student('a') });
      const other = newAttempt(id('l2'), { studentId: student('b') });
      await sut.repository.save(mine);
      await sut.repository.save(other);
      expect((await sut.restart().listByStudent(student('a'))).map((attempt) => attempt.state)).toEqual([mine.state]);
      expect((await sut.repository.listByStudent(student('b'))).map((attempt) => attempt.state)).toEqual([other.state]);
      expect(await sut.repository.listByStudent(student('ninguem'))).toEqual([]);
    });

    it('refuses to change a finished attempt (REGRAS 10), keeping the stored result', async () => {
      const open = newAttempt(id('f1'), { studentId: student('x'), mode: 'EXAM' });
      const answered = open.select(open.state.questions[0].props.id, 'A', T0 + 1).getOrThrow();
      const finished = answered.finish(T0 + 2).getOrThrow();
      await sut.repository.save(finished);
      await expect(sut.repository.save(answered)).rejects.toBeInstanceOf(AttemptAlreadyFinishedError);
      const other = finished.state.questions[1].props.id;
      const tampered = ExamAttempt.restore({ ...finished.state, answers: { ...finished.state.answers, [other]: ['B'] } }).getOrThrow();
      await expect(sut.repository.save(tampered)).rejects.toBeInstanceOf(AttemptAlreadyFinishedError);
      expect((await sut.restart().findById(open.id))?.state).toEqual(finished.state);
    });

    it('saving the very same finished state again does nothing (idempotent)', async () => {
      const finished = newAttempt(id('f2'), { studentId: student('x'), mode: 'EXAM' }).finish(T0 + 2).getOrThrow();
      await sut.repository.save(finished);
      await expect(sut.repository.save(finished)).resolves.toBeUndefined();
    });

    it('deletes only the attempts of the given student and tells how many', async () => {
      await sut.repository.save(newAttempt(id('d1'), { studentId: student('a') }));
      await sut.repository.save(newAttempt(id('d2'), { studentId: student('a') }));
      await sut.repository.save(newAttempt(id('d3'), { studentId: student('b') }));
      expect(await sut.repository.deleteByStudent(student('a'))).toBe(2);
      expect(await sut.restart().listByStudent(student('a'))).toEqual([]);
      expect(await sut.restart().listByStudent(student('b'))).toHaveLength(1);
      expect(await sut.repository.deleteByStudent(student('a'))).toBe(0);
    });

    it('deletes finished attempts too', async () => {
      await sut.repository.save(newAttempt(id('d4'), { studentId: student('c'), mode: 'EXAM' }).finish(T0 + 2).getOrThrow());
      expect(await sut.repository.deleteByStudent(student('c'))).toBe(1);
    });
  });
}
