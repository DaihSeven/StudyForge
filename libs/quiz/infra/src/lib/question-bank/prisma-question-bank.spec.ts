import type { PrismaService } from '@studyforge/shared/prisma';
import { bankQuestion } from '../../testing/exam-fixtures';
import { PrismaQuestionBank } from './prisma-question-bank';

/** Sem banco: um PrismaService de mentira que só registra as chamadas. O comportamento contra o Postgres está no teste de integração (CI). */
function fakePrisma(rows: unknown[] = []) {
  const calls = { findMany: [] as unknown[], upsert: [] as unknown[], transactions: [] as number[] };
  const prisma = {
    questionBankQuestion: {
      findMany: jest.fn(async (args: unknown) => {
        calls.findMany.push(args);
        return rows;
      }),
      upsert: jest.fn((args: unknown) => {
        calls.upsert.push(args);
        return args;
      }),
    },
    $transaction: jest.fn(async (operations: unknown[]) => {
      calls.transactions.push(operations.length);
      return operations;
    }),
  };
  return { prisma: prisma as unknown as PrismaService, calls };
}

describe('PrismaQuestionBank (sem banco)', () => {
  it('lists the candidates filtering by certification and guide version, selecting only id and domain', async () => {
    const { prisma, calls } = fakePrisma([{ id: 'a', domainId: 'D1' }]);
    expect(await new PrismaQuestionBank(prisma).listApprovedCandidates('FIC-01', 'v1')).toEqual([{ id: 'a', domainId: 'D1' }]);
    expect(calls.findMany[0]).toEqual({ where: { certificationCode: 'FIC-01', guideVersion: 'v1' }, select: { id: true, domainId: true } });
  });

  it('does not query when asked for no ids', async () => {
    const { prisma, calls } = fakePrisma();
    expect(await new PrismaQuestionBank(prisma).findByIds([])).toEqual([]);
    expect(calls.findMany).toHaveLength(0);
  });

  it('maps rows back to bank questions, with the format from the counts and the alternatives', async () => {
    const row = {
      id: 'a',
      certificationCode: 'FIC-01',
      domainId: 'D1',
      guideVersion: 'v1',
      alternativesCount: 3,
      correctCount: 1,
      statement: 'Enunciado?',
      explanation: 'Porque sim.',
      alternatives: [{ letter: 'A', text: 'x', isCorrect: true }, { letter: 'B', text: 'y', isCorrect: false }, { letter: 'C', text: 'z', isCorrect: false }],
    };
    const { prisma, calls } = fakePrisma([row]);
    const [question] = await new PrismaQuestionBank(prisma).findByIds(['a']);
    expect(question).toEqual({
      guideVersion: 'v1',
      props: { id: 'a', certificationCode: 'FIC-01', domainId: 'D1', format: { alternatives: 3, correct: 1 }, statement: 'Enunciado?', explanation: 'Porque sim.', alternatives: row.alternatives },
    });
    expect(calls.findMany[0]).toMatchObject({ where: { id: { in: ['a'] } }, include: { alternatives: { orderBy: { letter: 'asc' } } } });
  });

  it('upserts each question replacing its alternatives, and sets approvedAt', async () => {
    const { prisma, calls } = fakePrisma();
    await new PrismaQuestionBank(prisma).saveMany([bankQuestion('a')]);
    const [args] = calls.upsert as { where: unknown; create: Record<string, unknown>; update: Record<string, unknown> }[];
    expect(args.where).toEqual({ id: 'a' });
    expect(args.create).toMatchObject({ id: 'a', certificationCode: 'FIC-01', guideVersion: 'ficticia-1', alternativesCount: 3, correctCount: 1 });
    expect(args.create['approvedAt']).toBeInstanceOf(Date);
    expect(args.update).toMatchObject({ alternatives: { deleteMany: {} } });
    expect(args.update).not.toHaveProperty('id');
  });

  it('writes a big batch in transactions of at most 50 questions', async () => {
    const { prisma, calls } = fakePrisma();
    await new PrismaQuestionBank(prisma).saveMany(Array.from({ length: 120 }, (_, index) => bankQuestion(`q${index}`)));
    expect(calls.transactions).toEqual([50, 50, 20]);
  });

  it('does nothing for an empty batch', async () => {
    const { prisma, calls } = fakePrisma();
    await new PrismaQuestionBank(prisma).saveMany([]);
    expect(calls.transactions).toEqual([]);
  });
});
