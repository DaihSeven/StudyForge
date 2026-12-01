import { PrismaService } from '@studyforge/shared/prisma';
import { randomUUID } from 'node:crypto';
import { bankQuestion } from '../../testing/exam-fixtures';
import { PrismaQuestionBank } from './prisma-question-bank';

/**
 * Grava no banco de `DATABASE_URL` (no CI, o service container Postgres, com a migration aplicada). Cada execução usa uma
 * certificação FICTÍCIA própria (`it-cert-<uuid>`) e apaga só o que criou.
 */
describe('PrismaQuestionBank (integration)', () => {
  const cert = `it-cert-${randomUUID()}`;
  const id = (name: string) => `${cert}-${name}`;
  const question = (name: string, domainId = 'D1', guideVersion = 'v1', overrides = {}) => bankQuestion(id(name), domainId, guideVersion, { certificationCode: cert, ...overrides });
  let prisma: PrismaService;
  let bank: PrismaQuestionBank;

  beforeAll(async () => {
    prisma = new PrismaService();
    await prisma.onModuleInit();
    bank = new PrismaQuestionBank(prisma);
  });
  afterAll(async () => {
    await prisma.questionBankQuestion.deleteMany({ where: { certificationCode: cert } });
    await prisma.onModuleDestroy();
  });

  it('saves a question with its alternatives and reads it back identical, alternatives in order', async () => {
    const original = question('roundtrip', 'D1', 'v1', { format: { alternatives: 4, correct: 2 }, alternatives: ['A', 'B', 'C', 'D'].map((letter) => ({ letter, text: `T${letter}`, isCorrect: letter === 'B' || letter === 'D' })) });
    await bank.saveMany([original]);
    expect(await bank.findByIds([id('roundtrip')])).toEqual([original]);
  });

  it('lists candidates filtered by certification and guide version', async () => {
    await bank.saveMany([question('c1', 'D1', 'v1'), question('c2', 'D2', 'v1'), question('c3', 'D1', 'v0')]);
    const candidates = await bank.listApprovedCandidates(cert, 'v1');
    expect(candidates.filter((c) => c.id !== id('roundtrip')).sort((a, b) => a.id.localeCompare(b.id))).toEqual([{ id: id('c1'), domainId: 'D1' }, { id: id('c2'), domainId: 'D2' }]);
    expect(await bank.listApprovedCandidates(cert, 'v-inexistente')).toEqual([]);
    expect(await bank.listApprovedCandidates(`${cert}-outra`, 'v1')).toEqual([]);
  });

  it('saving the same id again updates it, replacing the alternatives, without duplicating', async () => {
    await bank.saveMany([question('edit')]);
    await bank.saveMany([question('edit', 'D2', 'v2', { statement: 'Editada?', explanation: 'Nova explicação.', format: { alternatives: 4, correct: 1 }, alternatives: ['A', 'B', 'C', 'D'].map((letter) => ({ letter, text: `N${letter}`, isCorrect: letter === 'C' })) })]);
    const [read] = await bank.findByIds([id('edit')]);
    expect(read.props).toMatchObject({ statement: 'Editada?', domainId: 'D2', explanation: 'Nova explicação.', format: { alternatives: 4, correct: 1 } });
    expect(read.guideVersion).toBe('v2');
    expect(read.props.alternatives.map((a) => a.text)).toEqual(['NA', 'NB', 'NC', 'ND']);
    expect(await prisma.questionBankAlternative.count({ where: { questionId: id('edit') } })).toBe(4);
  });

  it('ignores unknown ids and an empty list', async () => {
    expect(await bank.findByIds([id('nao-existe')])).toEqual([]);
    expect(await bank.findByIds([])).toEqual([]);
  });

  it('records approvedAt on every question and removes the alternatives with the question (cascade)', async () => {
    await bank.saveMany([question('cascade')]);
    const row = await prisma.questionBankQuestion.findUniqueOrThrow({ where: { id: id('cascade') } });
    expect(row.approvedAt).toBeInstanceOf(Date);
    await prisma.questionBankQuestion.delete({ where: { id: id('cascade') } });
    expect(await prisma.questionBankAlternative.count({ where: { questionId: id('cascade') } })).toBe(0);
  });

  it('writes a batch bigger than one transaction chunk', async () => {
    await bank.saveMany(Array.from({ length: 120 }, (_, index) => question(`bulk-${index}`)));
    expect(await prisma.questionBankQuestion.count({ where: { id: { startsWith: id('bulk-') } } })).toBe(120);
  });
});
