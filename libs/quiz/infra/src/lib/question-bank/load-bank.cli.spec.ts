import type { LoadQuestionBankCommand, LoadQuestionBankReport } from '@studyforge/quiz/application';
import { formatLoadBankReport, parseLoadBankArgs, runLoadBank } from './load-bank.cli';

const report = (overrides: Partial<LoadQuestionBankReport> = {}): LoadQuestionBankReport => ({ applied: false, total: 3, accepted: 2, created: 1, updated: 1, unchanged: 0, rejected: [], ...overrides });

function setup(file: string | Error, result: LoadQuestionBankReport = report()) {
  const out: string[] = [];
  const errors: string[] = [];
  const commands: LoadQuestionBankCommand[] = [];
  const io = {
    readFile: jest.fn(async () => {
      if (file instanceof Error) {
        throw file;
      }
      return file;
    }),
    out: (line: string) => out.push(line),
    err: (line: string) => errors.push(line),
  };
  const loader = { execute: jest.fn(async (command: LoadQuestionBankCommand) => (commands.push(command), result)) };
  return { io, loader, out, errors, commands, run: (...argv: string[]) => runLoadBank(argv, loader, io) };
}

describe('parseLoadBankArgs', () => {
  it('reads the file and defaults to dry-run', () => {
    expect(parseLoadBankArgs(['dados.json'])).toEqual({ kind: 'run', file: 'dados.json', apply: false });
  });
  it('--apply (in any position) turns the write on', () => {
    expect(parseLoadBankArgs(['dados.json', '--apply'])).toEqual({ kind: 'run', file: 'dados.json', apply: true });
    expect(parseLoadBankArgs(['--apply', 'dados.json'])).toEqual({ kind: 'run', file: 'dados.json', apply: true });
  });
  it.each([[[]], [['--help']], [['-h']]])('shows the usage for %p', (argv) => {
    expect(parseLoadBankArgs(argv).kind).toBe('usage');
  });
  it('rejects an unknown option and a second file, with a reason', () => {
    expect(parseLoadBankArgs(['a.json', '--force'])).toMatchObject({ kind: 'error', message: expect.stringContaining('--force') });
    expect(parseLoadBankArgs(['a.json', 'b.json'])).toMatchObject({ kind: 'error' });
  });
});

describe('runLoadBank', () => {
  const file = JSON.stringify({ questions: [{ id: 'q1' }, { id: 'q2' }, { id: 'q3' }] });

  it('dry-run by default: passes apply=false, prints the report and says that nothing was written (exit 0)', async () => {
    const { run, commands, out } = setup(file);
    expect(await run('dados.json')).toBe(0);
    expect(commands).toEqual([{ questions: [{ id: 'q1' }, { id: 'q2' }, { id: 'q3' }], apply: false }]);
    expect(out.join('\n')).toContain('DRY-RUN');
    expect(out.join('\n')).toContain('Nada foi gravado');
    expect(out.join('\n')).toContain('--apply');
  });

  it('with --apply passes apply=true and says it was applied', async () => {
    const { run, commands, out } = setup(file, report({ applied: true }));
    expect(await run('dados.json', '--apply')).toBe(0);
    expect(commands[0].apply).toBe(true);
    expect(out.join('\n')).toContain('APLICADO');
    expect(out.join('\n')).not.toContain('Nada foi gravado');
  });

  it('exits 1 when some question was rejected (the valid ones are still handled), listing each with position, id, code and reason', async () => {
    const { run, out } = setup(file, report({ accepted: 1, rejected: [{ position: 2, questionId: 'q2', code: 'UNKNOWN_DOMAIN', message: 'Domain "D9" does not exist.' }, { position: 3, questionId: null, code: 'INVALID_STRUCTURE', message: 'item: bad' }] }));
    expect(await run('dados.json')).toBe(1);
    const text = out.join('\n');
    expect(text).toContain('questão 2 (q2) [UNKNOWN_DOMAIN]');
    expect(text).toContain('Domain "D9" does not exist.');
    expect(text).toContain('questão 3 [INVALID_STRUCTURE]');
  });

  it('exits 2 with the usage when there is no file', async () => {
    const { run, errors, loader } = setup(file);
    expect(await run()).toBe(2);
    expect(errors.join('\n')).toContain('Uso:');
    expect(loader.execute).not.toHaveBeenCalled();
  });

  it('--help prints the usage and exits 0 without loading', async () => {
    const { run, out, loader } = setup(file);
    expect(await run('--help')).toBe(0);
    expect(out.join('\n')).toContain('Uso:');
    expect(loader.execute).not.toHaveBeenCalled();
  });

  it('exits 2 for an unknown option', async () => {
    const { run, errors } = setup(file);
    expect(await run('a.json', '--force')).toBe(2);
    expect(errors.join('\n')).toContain('--force');
  });

  it('exits 2 when the file cannot be read, saying so, without loading', async () => {
    const { run, errors, loader } = setup(new Error('ENOENT: no such file'));
    expect(await run('nao-existe.json')).toBe(2);
    expect(errors.join('\n')).toContain('nao-existe.json');
    expect(loader.execute).not.toHaveBeenCalled();
  });

  it('exits 2 for a file that is not valid JSON', async () => {
    const { run, errors, loader } = setup('{ isto não é json');
    expect(await run('dados.json')).toBe(2);
    expect(errors.join('\n')).toContain('JSON');
    expect(loader.execute).not.toHaveBeenCalled();
  });

  it.each([['[]'], ['{}'], ['{"questions": "x"}'], ['42'], ['null']])('exits 2 when the JSON is %s instead of { "questions": [...] }', async (content) => {
    const { run, errors, loader } = setup(content);
    expect(await run('dados.json')).toBe(2);
    expect(errors.join('\n')).toContain('questions');
    expect(loader.execute).not.toHaveBeenCalled();
  });
});

describe('formatLoadBankReport', () => {
  it('summarizes the counts', () => {
    const text = formatLoadBankReport(report({ total: 10, accepted: 7, created: 4, updated: 2, unchanged: 1, rejected: [{ position: 1, questionId: 'x', code: 'C', message: 'm' }, { position: 2, questionId: 'y', code: 'C', message: 'm' }, { position: 3, questionId: 'z', code: 'C', message: 'm' }] })).join('\n');
    expect(text).toContain('10');
    expect(text).toMatch(/novas: 4/);
    expect(text).toMatch(/atualizadas: 2/);
    expect(text).toMatch(/sem mudança: 1/);
    expect(text).toMatch(/Rejeitadas: 3/);
  });
});
