import { mkdir, mkdtemp, rm, writeFile, chmod } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { edit, guideWith, VALID_GUIDE } from '../../testing/guide-fixtures';
import { FileSystemGuideSource, GuideDirectoryError } from './file-system-guide.source';

let dir: string;
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'guias-'));
});
afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});
const put = (name: string, content: string) => writeFile(join(dir, name), content, 'utf8');
const names = async () => (await new FileSystemGuideSource(dir).loadAll()).map((entry) => entry.fileName);

describe('FileSystemGuideSource', () => {
  it('reads each guide (*.md) of the directory and parses it, in a stable order by file name', async () => {
    await put('exemplo-fic-02.md', guideWith('Exemplo', 'FIC-02'));
    await put('exemplo-fic-01.md', VALID_GUIDE);
    const entries = await new FileSystemGuideSource(dir).loadAll();
    expect(entries.map((e) => e.fileName)).toEqual(['exemplo-fic-01.md', 'exemplo-fic-02.md']);
    expect(entries[0].parsed.getOrThrow().certification.code).toBe('FIC-01');
    expect(entries[1].parsed.getOrThrow().certification.code).toBe('FIC-02');
  });

  it('ignores _modelo.md, README.md, other extensions and sub-directories (even one named *.md)', async () => {
    await put('exemplo-fic-01.md', VALID_GUIDE);
    await put('_modelo.md', 'modelo');
    await put('README.md', 'leia-me');
    await put('readme.MD', 'leia-me');
    await put('notas.txt', 'texto');
    await put('imagem.png', 'x');
    await mkdir(join(dir, 'historico.md'));
    expect(await names()).toEqual(['exemplo-fic-01.md']);
  });

  it('takes *.MD in any case', async () => {
    await put('EXEMPLO-FIC-01.MD', VALID_GUIDE);
    expect(await names()).toEqual(['EXEMPLO-FIC-01.MD']);
  });

  it('turns the problems of an invalid guide into an error entry with file and line, without stopping at the first file', async () => {
    await put('exemplo-fic-01.md', edit(VALID_GUIDE, '| Tempo (minutos) | 90 |', '| Tempo (minutos) | muito |'));
    await put('exemplo-fic-02.md', guideWith('Exemplo', 'FIC-02'));
    const [first, second] = await new FileSystemGuideSource(dir).loadAll();
    expect(first.parsed.isErr() && first.parsed.error[0]).toMatchObject({ file: 'exemplo-fic-01.md', code: 'INVALID_NUMBER' });
    expect(first.parsed.isErr() && first.parsed.error[0].line).toBeGreaterThan(0);
    expect(second.parsed.isOk()).toBe(true);
  });

  it('reads UTF-8 with accents', async () => {
    await put('exemplo-fic-01.md', VALID_GUIDE);
    const [entry] = await new FileSystemGuideSource(dir).loadAll();
    expect(entry.parsed.getOrThrow().domains[1].name).toBe('Segurança fictícia');
  });

  it('an empty directory gives no entries', async () => {
    expect(await names()).toEqual([]);
  });

  it('fails with GuideDirectoryError (naming the path) when the directory does not exist', async () => {
    const missing = join(dir, 'nao-existe');
    const error = await new FileSystemGuideSource(missing).loadAll().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(GuideDirectoryError);
    expect((error as GuideDirectoryError).message).toContain(missing);
    expect((error as GuideDirectoryError).message).toContain('GUIDES_DIR');
  });

  it('turns an unreadable file into an UNREADABLE_FILE entry that names the file', async () => {
    if (process.getuid?.() === 0) {
      return; // como root o chmod não impede a leitura
    }
    await put('exemplo-fic-01.md', VALID_GUIDE);
    await chmod(join(dir, 'exemplo-fic-01.md'), 0o000);
    const [entry] = await new FileSystemGuideSource(dir).loadAll();
    expect(entry.parsed.isErr() && entry.parsed.error[0]).toMatchObject({ file: 'exemplo-fic-01.md', code: 'UNREADABLE_FILE' });
  });
});
