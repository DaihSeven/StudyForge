import { bankQuestion } from '../../testing/exam-fixtures';
import { InMemoryQuestionBank } from './in-memory-question-bank';

describe('InMemoryQuestionBank (fake dos testes)', () => {
  it('lists candidates (id and domain) of one certification and guide version only', async () => {
    const bank = new InMemoryQuestionBank([bankQuestion('a', 'D1'), bankQuestion('b', 'D2'), bankQuestion('old', 'D1', 'ficticia-0'), bankQuestion('other', 'D1', 'ficticia-1', { certificationCode: 'FIC-02' })]);
    expect(await bank.listApprovedCandidates('FIC-01', 'ficticia-1')).toEqual([{ id: 'a', domainId: 'D1' }, { id: 'b', domainId: 'D2' }]);
    expect(await bank.listApprovedCandidates('FIC-01', 'nenhuma')).toEqual([]);
  });

  it('finds full questions by id and skips unknown ids', async () => {
    const bank = new InMemoryQuestionBank([bankQuestion('a'), bankQuestion('b')]);
    expect((await bank.findByIds(['b', 'nope', 'a'])).map((q) => q.props.id)).toEqual(['b', 'a']);
    expect(await bank.findByIds([])).toEqual([]);
  });

  it('saveMany creates and updates by id', async () => {
    const bank = new InMemoryQuestionBank([bankQuestion('a')]);
    await bank.saveMany([bankQuestion('a', 'D1', 'ficticia-1', { statement: 'Novo?' }), bankQuestion('c')]);
    expect(bank.size).toBe(2);
    expect((await bank.findByIds(['a']))[0].props.statement).toBe('Novo?');
  });

  it('keeps copies: changing what came back (or what was passed in) does not change the stored question', async () => {
    const original = bankQuestion('a');
    const bank = new InMemoryQuestionBank([original]);
    (original.props as { statement: string }).statement = 'mexeu por fora';
    const [read] = await bank.findByIds(['a']);
    (read.props as { statement: string }).statement = 'mexeu no retorno';
    expect((await bank.findByIds(['a']))[0].props.statement).toBe('Enunciado de a?');
  });
});
