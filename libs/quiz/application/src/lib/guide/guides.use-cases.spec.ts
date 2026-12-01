import { CertificationSummarySchema, ExamProfileSchema } from '@studyforge/shared/contracts';
import { err, ok } from '@studyforge/shared/domain';
import { guideFile, guideProps } from '../../testing/support';
import { GetCertificationProfileUseCase, ListCertificationsUseCase } from '../use-cases/certification.use-cases';
import { GuideLoadFailedError } from './guide-load-failed.error';
import type { GuideLoadIssue, GuideSource, GuideSourceEntry } from './guide-source.port';
import { LoadGuidesUseCase } from './load-guides.use-case';

const good = (code: string, provider = 'Exemplo', fileName = guideFile(code, provider)): GuideSourceEntry => ({ fileName, parsed: ok(guideProps(code, provider)) });
const bad = (fileName: string, issues: GuideLoadIssue[]): GuideSourceEntry => ({ fileName, parsed: err(issues) });
const sourceOf = (entries: GuideSourceEntry[]): GuideSource => ({ loadAll: async () => entries });
const load = (entries: GuideSourceEntry[]) => new LoadGuidesUseCase(sourceOf(entries)).execute();
const failure = async (entries: GuideSourceEntry[]) => {
  const result = await load(entries);
  if (result.isOk()) {
    throw new Error('esperava falha');
  }
  return result.error;
};

describe('LoadGuidesUseCase — carga dos guias na subida', () => {
  it('builds the router with every valid guide', async () => {
    const router = (await load([good('FIC-01'), good('FIC-02')])).getOrThrow();
    expect(router.size).toBe(2);
    expect(router.find('FIC-02').getOrThrow().props.certification.code).toBe('FIC-02');
  });

  it('loads an empty list of guides as an empty router (no guide delivered yet)', async () => {
    expect((await load([])).getOrThrow().size).toBe(0);
  });

  it('runs every profile through the domain validation: weights that do not add up to 100 fail with the file name', async () => {
    const entry: GuideSourceEntry = {
      fileName: guideFile('FIC-01'),
      parsed: ok(guideProps('FIC-01', 'Exemplo', { domains: [{ id: 'D1', name: 'D1', description: 'd', weightPercent: 60 }, { id: 'D2', name: 'D2', description: 'd', weightPercent: 39 }] })),
    };
    const error = await failure([entry]);
    expect(error).toBeInstanceOf(GuideLoadFailedError);
    expect(error.issues).toEqual([expect.objectContaining({ file: 'exemplo-fic-01.md', code: 'INVALID_WEIGHTS_SUM' })]);
  });

  it.each([
    ['weights above 100', { domains: [{ id: 'D1', name: 'D1', description: 'd', weightPercent: 60 }, { id: 'D2', name: 'D2', description: 'd', weightPercent: 41 }] }, 'INVALID_WEIGHTS_SUM'],
    ['an exam size above the total', { totalQuestions: 25, examSizes: [25, 65] }, 'INVALID_EXAM_SIZE'],
    ['a passing score of 0', { passingScorePercent: 0 }, 'INVALID_PASSING_SCORE'],
    ['a repeated format', { questionTypes: [{ alternatives: 4, correct: 1 }, { alternatives: 4, correct: 1 }] }, 'DUPLICATE_QUESTION_FORMAT'],
    ['a blank official passing score', { officialPassingScore: '  ' }, 'EMPTY_TEXT'],
  ])('refuses a guide with %s', async (_label, overrides, code) => {
    const error = await failure([{ fileName: guideFile('FIC-01'), parsed: ok(guideProps('FIC-01', 'Exemplo', overrides)) }]);
    expect(error.issues.map((i) => i.code)).toEqual([code]);
  });

  it('passes the parser problems through, with file and line', async () => {
    const issue = { file: 'exemplo-fic-01.md', line: 12, code: 'INVALID_NUMBER', message: 'Tempo precisa ser inteiro.' };
    const error = await failure([bad('exemplo-fic-01.md', [issue])]);
    expect(error.issues).toEqual([issue]);
  });

  it('collects the problems of ALL the files before failing, none hidden by the others', async () => {
    const error = await failure([
      good('FIC-01'),
      bad('exemplo-fic-02.md', [{ file: 'exemplo-fic-02.md', line: 3, code: 'MISSING_FIELD', message: 'Falta o campo X.' }]),
      { fileName: guideFile('FIC-03'), parsed: ok(guideProps('FIC-03', 'Exemplo', { passingScorePercent: 101 })) },
    ]);
    expect(error.issues.map((i) => [i.file, i.code])).toEqual([
      ['exemplo-fic-02.md', 'MISSING_FIELD'],
      ['exemplo-fic-03.md', 'INVALID_PASSING_SCORE'],
    ]);
  });

  it('refuses two guides with the same certification code, naming both files', async () => {
    const error = await failure([good('FIC-01'), { fileName: 'copia-exemplo-fic-01.md', parsed: ok(guideProps('FIC-01', 'Copia Exemplo')) }]);
    expect(error.issues[0]).toMatchObject({ code: 'DUPLICATE_CERTIFICATION_CODE' });
    expect(error.issues[0].file).toContain('exemplo-fic-01.md');
  });

  it('refuses a file whose name does not match the provider and the code inside it', async () => {
    const error = await failure([good('FIC-02', 'Exemplo', 'fic-01.md')]);
    expect(error.issues).toEqual([expect.objectContaining({ file: 'fic-01.md', code: 'FILENAME_CODE_MISMATCH' })]);
  });

  it('the error message lists every problem as file:line [code] message, ready to show when the API refuses to start', async () => {
    const error = await failure([bad('exemplo-fic-02.md', [{ file: 'exemplo-fic-02.md', line: 3, code: 'MISSING_FIELD', message: 'Falta o campo X.' }])]);
    expect(error.code).toBe('GUIDES_INVALID');
    expect(error.message).toContain('exemplo-fic-02.md:3 [MISSING_FIELD] Falta o campo X.');
    expect(error.message).toContain('1 problem(s)');
  });
});

describe('ListCertificationsUseCase e GetCertificationProfileUseCase', () => {
  async function router() {
    return (await load([good('FIC-02'), good('FIC-01')])).getOrThrow();
  }

  it('lists a summary of every loaded guide in a stable order by code, valid for the contract', async () => {
    const list = new ListCertificationsUseCase(await router()).execute();
    expect(list.map((c) => c.code)).toEqual(['FIC-01', 'FIC-02']);
    expect(list.every((c) => CertificationSummarySchema.safeParse(c).success)).toBe(true);
    expect(list[0]).toEqual({ code: 'FIC-01', provider: 'Exemplo', name: 'Certificação FIC-01', guideVersion: 'ficticia-1' });
  });

  it('lists nothing when there are no guides', async () => {
    expect(new ListCertificationsUseCase((await load([])).getOrThrow()).execute()).toEqual([]);
  });

  it('returns the full profile of the requested code, with the domain descriptions and the official passing score, valid for the contract', async () => {
    const profile = new GetCertificationProfileUseCase(await router()).execute({ code: 'fic-01' }).getOrThrow();
    expect(ExamProfileSchema.safeParse(profile).success).toBe(true);
    expect(profile.certification.code).toBe('FIC-01');
    expect(profile.domains.map((d) => d.description)).toEqual(['Descrição 1', 'Descrição 2']);
    expect(profile.officialPassingScore).toBe('700 de 1.000');
    expect(profile.passingScorePercent).toBe(70);
  });

  it('does not put officialPassingScore in the profile when the guide has none', async () => {
    const entry: GuideSourceEntry = { fileName: guideFile('FIC-01'), parsed: ok(guideProps('FIC-01', 'Exemplo', { officialPassingScore: undefined })) };
    const profile = new GetCertificationProfileUseCase((await load([entry])).getOrThrow()).execute({ code: 'FIC-01' }).getOrThrow();
    expect('officialPassingScore' in profile).toBe(false);
  });

  it('answers CERTIFICATION_NOT_FOUND for an unknown code and INVALID_CERTIFICATION_CODE for a blank one', async () => {
    const useCase = new GetCertificationProfileUseCase(await router());
    const missing = useCase.execute({ code: 'NAO-EXISTE' });
    expect(missing.isErr() && missing.error.code).toBe('CERTIFICATION_NOT_FOUND');
    const blank = useCase.execute({ code: '  ' });
    expect(blank.isErr() && blank.error.code).toBe('INVALID_CERTIFICATION_CODE');
  });

  it('returns exactly the guide of the code, never mixing two guides', async () => {
    const useCase = new GetCertificationProfileUseCase(await router());
    expect(useCase.execute({ code: 'FIC-02' }).getOrThrow().certification.name).toBe('Certificação FIC-02');
    expect(useCase.execute({ code: 'FIC-01' }).getOrThrow().certification.name).toBe('Certificação FIC-01');
  });
});
