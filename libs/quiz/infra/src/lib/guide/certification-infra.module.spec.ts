import { Test } from '@nestjs/testing';
import { GetCertificationProfileUseCase, GuideLoadFailedError, ListCertificationsUseCase } from '@studyforge/quiz/application';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { edit, guideWith, VALID_GUIDE } from '../../testing/guide-fixtures';
import { CertificationInfraModule, GUIDES_DIR_TOKEN, resolveGuidesDir } from './certification-infra.module';

let dir: string;
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'guias-mod-'));
});
afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});
const build = () => Test.createTestingModule({ imports: [CertificationInfraModule] }).overrideProvider(GUIDES_DIR_TOKEN).useValue(dir).compile();

describe('resolveGuidesDir', () => {
  it('uses GUIDES_DIR when it is set (trimmed)', () => {
    expect(resolveGuidesDir({ GUIDES_DIR: ' /dados/guias ' }, '/app')).toBe('/dados/guias');
  });
  it('falls back to guias/ next to the API code when GUIDES_DIR is missing or blank', () => {
    expect(resolveGuidesDir({}, '/app/dist')).toBe(join('/app/dist', 'guias'));
    expect(resolveGuidesDir({ GUIDES_DIR: '  ' }, '/app/dist')).toBe(join('/app/dist', 'guias'));
  });
});

describe('CertificationInfraModule — carga na subida', () => {
  it('loads the guides once and serves the list and the profile through the use cases', async () => {
    await writeFile(join(dir, 'exemplo-fic-01.md'), VALID_GUIDE);
    await writeFile(join(dir, 'exemplo-fic-02.md'), guideWith('Exemplo', 'FIC-02'));
    const moduleRef = await build();
    expect(moduleRef.get(ListCertificationsUseCase).execute().map((c) => c.code)).toEqual(['FIC-01', 'FIC-02']);
    const profile = moduleRef.get(GetCertificationProfileUseCase).execute({ code: 'fic-02' }).getOrThrow();
    expect(profile.certification.code).toBe('FIC-02');
    expect(profile.officialPassingScore).toBe('700 de 1.000');
  });

  it('starts with an empty directory (no guide delivered yet) and lists nothing', async () => {
    const moduleRef = await build();
    expect(moduleRef.get(ListCertificationsUseCase).execute()).toEqual([]);
  });

  it('REFUSES TO START when a guide is invalid, listing every problem of every file', async () => {
    await writeFile(join(dir, 'exemplo-fic-01.md'), edit(VALID_GUIDE, '| Tempo (minutos) | 90 |', '| Tempo (minutos) | muito |'));
    await writeFile(join(dir, 'exemplo-fic-02.md'), edit(guideWith('Exemplo', 'FIC-02'), '| D1 | Conceitos fictícios | 40 |', '| D1 | Conceitos fictícios | 41 |'));
    const error = await build().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(GuideLoadFailedError);
    const message = (error as GuideLoadFailedError).message;
    expect(message).toContain('exemplo-fic-01.md');
    expect(message).toContain('INVALID_NUMBER');
    expect(message).toContain('exemplo-fic-02.md');
    expect(message).toContain('INVALID_WEIGHTS_SUM');
  });

  it('REFUSES TO START when the weights do not add up to 100', async () => {
    await writeFile(join(dir, 'exemplo-fic-01.md'), edit(VALID_GUIDE, '| D4 | Custos fictícios | 10 |', '| D4 | Custos fictícios | 9 |'));
    const error = await build().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(GuideLoadFailedError);
    expect((error as GuideLoadFailedError).issues.map((i) => i.code)).toEqual(['INVALID_WEIGHTS_SUM']);
  });

  it('REFUSES TO START when the guides directory does not exist', async () => {
    const error = await Test.createTestingModule({ imports: [CertificationInfraModule] })
      .overrideProvider(GUIDES_DIR_TOKEN)
      .useValue(join(dir, 'nao-existe'))
      .compile()
      .catch((e: unknown) => e);
    expect((error as Error).name).toBe('GuideDirectoryError');
  });
});
