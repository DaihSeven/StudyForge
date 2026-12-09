import { AttemptAlreadyFinishedError } from '@studyforge/quiz/application';
import { ExamAttempt, ExamProfile } from '@studyforge/quiz/domain';
import { EntityId } from '@studyforge/shared/domain';
import type { PrismaService } from '@studyforge/shared/prisma';
import { newAttempt, studied, T0 } from '../../testing/exam-attempt-repository.contract';
import { toRecord, type ExamAttemptRecord } from './exam-attempt-record.mapper';
import { PrismaExamAttemptRepository } from './prisma-exam-attempt.repository';

/** Sem banco: um PrismaService de mentira que guarda as linhas. O comportamento contra o Postgres está no teste de integração (CI). */
function fakePrisma(initial: ExamAttemptRecord[] = []) {
  const rows = new Map<string, ExamAttemptRecord>(initial.map((row) => [row.id, row]));
  const calls: { method: string; args: unknown }[] = [];
  const model = {
    updateMany: jest.fn(async (args: { where: { id: string; finishedAt: null }; data: Record<string, unknown> }) => {
      calls.push({ method: 'updateMany', args });
      const row = rows.get(args.where.id);
      if (!row || row.finishedAt !== null) {
        return { count: 0 };
      }
      rows.set(row.id, { ...row, ...args.data } as ExamAttemptRecord);
      return { count: 1 };
    }),
    findUnique: jest.fn(async (args: { where: { id: string } }) => {
      calls.push({ method: 'findUnique', args });
      return rows.get(args.where.id) ?? null;
    }),
    create: jest.fn(async (args: { data: ExamAttemptRecord }) => {
      calls.push({ method: 'create', args });
      rows.set(args.data.id, args.data);
      return args.data;
    }),
    findMany: jest.fn(async (args: unknown) => {
      calls.push({ method: 'findMany', args });
      return [...rows.values()];
    }),
    deleteMany: jest.fn(async (args: { where: { studentId: string } }) => {
      calls.push({ method: 'deleteMany', args });
      const ids = [...rows.values()].filter((row) => row.studentId === args.where.studentId).map((row) => row.id);
      ids.forEach((id) => rows.delete(id));
      return { count: ids.length };
    }),
  };
  return { prisma: { examAttemptRecord: model } as unknown as PrismaService, rows, calls, model };
}

describe('PrismaExamAttemptRepository (sem banco)', () => {
  it('treats an optional undefined field of the profile as equal to its absence when the same finished state is saved again', async () => {
    const { prisma } = fakePrisma();
    const repository = new PrismaExamAttemptRepository(prisma);
    const base = newAttempt('u1', { mode: 'EXAM' });
    const profile = ExamProfile.create({ ...base.state.profile.props, officialPassingScore: undefined }).getOrThrow();
    const finished = ExamAttempt.restore({ ...base.state, profile, finishedAt: T0 + 1, finishedBy: 'USER' }).getOrThrow();
    await repository.save(finished);
    await expect(repository.save(finished)).resolves.toBeUndefined();
  });


  it('creates the row when the attempt is new, without the id inside the update data', async () => {
    const { prisma, rows, calls } = fakePrisma();
    await new PrismaExamAttemptRepository(prisma).save(newAttempt('a1'));
    expect(rows.get('a1')).toMatchObject({ id: 'a1', ownerKind: 'GENERAL', organizationId: null, guideVersion: 'ficticia-1' });
    expect(calls.map((call) => call.method)).toEqual(['updateMany', 'findUnique', 'create']);
    expect((calls[0].args as { data: object }).data).not.toHaveProperty('id');
    expect((calls[0].args as { where: object }).where).toEqual({ id: 'a1', finishedAt: null });
  });

  it('updates an open attempt in a single conditional write, only while it is not finished', async () => {
    const { prisma, rows, calls } = fakePrisma();
    const repository = new PrismaExamAttemptRepository(prisma);
    const first = newAttempt('a1');
    await repository.save(first);
    calls.length = 0;
    await repository.save(studied(first, 2));
    expect(calls.map((call) => call.method)).toEqual(['updateMany']);
    expect(rows.get('a1')?.confirmed).toHaveLength(2);
  });

  it('refuses to change a finished attempt, and keeps the stored row', async () => {
    const { prisma, rows } = fakePrisma();
    const repository = new PrismaExamAttemptRepository(prisma);
    const open = newAttempt('f1', { mode: 'EXAM' });
    const finished = open.finish(T0 + 1).getOrThrow();
    await repository.save(finished);
    const before = rows.get('f1');
    await expect(repository.save(open)).rejects.toBeInstanceOf(AttemptAlreadyFinishedError);
    expect(rows.get('f1')).toBe(before);
  });

  it('accepts the very same finished state again without writing', async () => {
    const { prisma, model } = fakePrisma();
    const repository = new PrismaExamAttemptRepository(prisma);
    const finished = newAttempt('f2', { mode: 'EXAM' }).finish(T0 + 1).getOrThrow();
    await repository.save(finished);
    model.create.mockClear();
    await expect(repository.save(finished)).resolves.toBeUndefined();
    expect(model.create).not.toHaveBeenCalled();
  });

  it('tries again as an update when a concurrent request created the row first (unique violation)', async () => {
    const { prisma, model, rows } = fakePrisma();
    const attempt = newAttempt('r1');
    model.create.mockImplementationOnce(async (args: { data: ExamAttemptRecord }) => {
      rows.set(args.data.id, args.data);
      throw Object.assign(new Error('Unique constraint failed'), { code: 'P2002' });
    });
    await expect(new PrismaExamAttemptRepository(prisma).save(attempt)).resolves.toBeUndefined();
  });

  it('does not hide other database errors', async () => {
    const { prisma, model } = fakePrisma();
    model.create.mockRejectedValueOnce(new Error('connection lost'));
    await expect(new PrismaExamAttemptRepository(prisma).save(newAttempt('e1'))).rejects.toThrow('connection lost');
  });

  it('finds by id and rebuilds the aggregate; unknown id gives null', async () => {
    const attempt = newAttempt('b1');
    const { prisma } = fakePrisma([toRecord(attempt) as unknown as ExamAttemptRecord]);
    const repository = new PrismaExamAttemptRepository(prisma);
    expect((await repository.findById(EntityId.create('b1')))?.state).toEqual(attempt.state);
    expect(await repository.findById(EntityId.create('zzz'))).toBeNull();
  });

  it('lists by student filtering in the query and ordering by start', async () => {
    const attempt = newAttempt('b2', { studentId: 'alguem' });
    const { prisma, calls } = fakePrisma([toRecord(attempt) as unknown as ExamAttemptRecord]);
    const list = await new PrismaExamAttemptRepository(prisma).listByStudent('alguem');
    expect(list.map((item) => item.state)).toEqual([attempt.state]);
    expect(calls.find((call) => call.method === 'findMany')?.args).toEqual({ where: { studentId: 'alguem' }, orderBy: { startedAt: 'asc' } });
  });

  it('deletes by student and returns the count', async () => {
    const { prisma, calls } = fakePrisma([toRecord(newAttempt('d1', { studentId: 'a' })) as unknown as ExamAttemptRecord, toRecord(newAttempt('d2', { studentId: 'b' })) as unknown as ExamAttemptRecord]);
    expect(await new PrismaExamAttemptRepository(prisma).deleteByStudent('a')).toBe(1);
    expect(calls.find((call) => call.method === 'deleteMany')?.args).toEqual({ where: { studentId: 'a' } });
  });
});
