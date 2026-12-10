import { ExamAttempt, ExamQuestion } from '@studyforge/quiz/domain';
import { EntityId } from '@studyforge/shared/domain';
import { PrismaService } from '@studyforge/shared/prisma';
import { randomUUID } from 'node:crypto';
import { examAttemptRepositoryContract, newAttempt, studied, T0 } from '../../testing/exam-attempt-repository.contract';
import { bankQuestion, fictitiousProfile } from '../../testing/exam-fixtures';
import { AttemptHistorySeenQuestions } from '../question-bank/attempt-history-seen-questions';
import { PrismaQuestionBank } from '../question-bank/prisma-question-bank';
import { PrismaExamAttemptRepository } from './prisma-exam-attempt.repository';

/**
 * Grava no banco de `DATABASE_URL`. SÓ RODA com INTEGRATION_DB=true (o job "Integration (Postgres)" do CI, contra o service container
 * descartável): fora disso é pulado pela trava do jest.integration-gate.js. Cada execução usa ids próprios e apaga só o que criou.
 * Nada abre conexão fora dos hooks, então um `describe` pulado nunca encosta no banco.
 */
describe('exam_attempts (integration)', () => {
  const run = `it-${randomUUID()}`;
  const id = (name: string) => `${run}-${name}`;
  const student = `${run}-student`;
  let prisma: PrismaService;
  let repository: PrismaExamAttemptRepository;
  const opened: PrismaService[] = [];

  /** Uma instância NOVA sobre o mesmo banco, como depois de reiniciar a API. */
  const restarted = async (): Promise<PrismaExamAttemptRepository> => {
    const fresh = new PrismaService();
    await fresh.onModuleInit();
    opened.push(fresh);
    return new PrismaExamAttemptRepository(fresh);
  };

  beforeAll(async () => {
    prisma = new PrismaService();
    await prisma.onModuleInit();
    repository = new PrismaExamAttemptRepository(prisma);
  });
  afterAll(async () => {
    await prisma.examAttemptRecord.deleteMany({ where: { id: { startsWith: run } } });
    await prisma.questionBankQuestion.deleteMany({ where: { id: { startsWith: run } } });
    await Promise.all([prisma, ...opened].map((service) => service.onModuleDestroy()));
  });

  // O mesmo contrato do repositório em memória (a suíte compartilhada).
  examAttemptRepositoryContract('PrismaExamAttemptRepository', async ({ prefix }) => {
    const fresh = await restarted();
    return {
      repository,
      restart: () => fresh,
      cleanup: async () => {
        await prisma.examAttemptRecord.deleteMany({ where: { id: { startsWith: prefix } } });
      },
    };
  });

  it('keeps the snapshot of the questions when the bank question is edited or deleted (REGRAS 8)', async () => {
    const bank = new PrismaQuestionBank(prisma);
    const profile = fictitiousProfile();
    const bankQuestions = ['a-D1', 'b-D1', 'c-D2', 'd-D2'].map((name) => bankQuestion(id(name), name.split('-')[1]));
    await bank.saveMany(bankQuestions);
    const questions = bankQuestions.map(({ props }) => ExamQuestion.create(props, profile).getOrThrow());
    const attempt = ExamAttempt.start({ id: EntityId.create(id('snap')), owner: { kind: 'GENERAL', studentId: EntityId.create(student) }, profile, questions, mode: 'STUDY', now: T0 }).getOrThrow();
    await repository.save(attempt);

    await bank.saveMany([bankQuestion(id('a-D1'), 'D1', 'ficticia-2', { statement: 'EDITADA depois da tentativa?', explanation: 'Nova explicação.' })]);
    await prisma.questionBankQuestion.delete({ where: { id: id('b-D1') } });

    const read = await (await restarted()).findById(EntityId.create(id('snap')));
    expect(read?.state.questions.map((question) => question.props)).toEqual(bankQuestions.map(({ props }) => props));
    expect(read?.state.questions[0].props.statement).not.toContain('EDITADA');
  });

  it('keeps the guide version of the profile the attempt was made with', async () => {
    await repository.save(newAttempt(id('ver'), { studentId: student }));
    const row = await prisma.examAttemptRecord.findUniqueOrThrow({ where: { id: id('ver') } });
    expect(row.guideVersion).toBe('ficticia-1');
    expect((row.profileSnapshot as { guideVersion: string }).guideVersion).toBe('ficticia-1');
  });

  it('the "seen" questions survive a restart: a new instance still knows what the student saw', async () => {
    const seenStudent = `${student}-seen`;
    await repository.save(studied(newAttempt(id('seen'), { studentId: seenStudent }), 1));
    const afterRestart = new AttemptHistorySeenQuestions(await restarted());
    expect([...(await afterRestart.idsSeenBy(seenStudent, 'fic-01'))].sort()).toEqual(['a-D1', 'b-D1', 'c-D2', 'd-D2']);
    expect([...(await afterRestart.idsSeenBy(seenStudent, 'OUTRA-99'))]).toEqual([]);
  });

  describe('CHECK constraints of the table (the owner rule lives in the database too)', () => {
    const base = (name: string) => ({
      id: id(name),
      studentId: student,
      certificationCode: 'FIC-01',
      guideVersion: 'ficticia-1',
      mode: 'STUDY' as const,
      durationMinutes: 10,
      startedAt: new Date(T0),
      answers: {},
      confirmed: [],
      profileSnapshot: {},
      questionsSnapshot: [],
    });

    it('refuses a general attempt with organizationId and a mentor attempt without it', async () => {
      await expect(prisma.examAttemptRecord.create({ data: { ...base('c1'), ownerKind: 'GENERAL', organizationId: 'org-1' } })).rejects.toThrow();
      await expect(prisma.examAttemptRecord.create({ data: { ...base('c2'), ownerKind: 'MENTOR', organizationId: null } })).rejects.toThrow();
      await expect(prisma.examAttemptRecord.create({ data: { ...base('c3'), ownerKind: 'MENTOR', organizationId: 'org-1' } })).resolves.toBeDefined();
      await expect(prisma.examAttemptRecord.create({ data: { ...base('c4'), ownerKind: 'GENERAL', organizationId: null } })).resolves.toBeDefined();
    });

    it('refuses finishedAt without finishedBy (and the other way), and a deadline outside the exam mode', async () => {
      await expect(prisma.examAttemptRecord.create({ data: { ...base('c5'), ownerKind: 'GENERAL', finishedAt: new Date(T0) } })).rejects.toThrow();
      await expect(prisma.examAttemptRecord.create({ data: { ...base('c6'), ownerKind: 'GENERAL', finishedBy: 'USER' } })).rejects.toThrow();
      await expect(prisma.examAttemptRecord.create({ data: { ...base('c7'), ownerKind: 'GENERAL', deadlineAt: new Date(T0) } })).rejects.toThrow();
      await expect(prisma.examAttemptRecord.create({ data: { ...base('c8'), ownerKind: 'GENERAL', mode: 'EXAM', deadlineAt: null } })).rejects.toThrow();
    });
  });
});
