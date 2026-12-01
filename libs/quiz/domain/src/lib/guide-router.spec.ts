import { profileProps } from '../testing/fixtures';
import { ExamProfile } from './exam-profile';
import { expectedGuideFileName, GuideRouter, normalizeCertificationCode, type GuideEntry } from './guide-router';
import type { InvalidExamCode } from './invalid-exam.error';

const profile = (provider: string, code: string, name = 'Certificação Fictícia') =>
  ExamProfile.create(profileProps({ certification: { provider, name, code } })).getOrThrow();
const entry = (provider: string, code: string, fileName?: string): GuideEntry => {
  const p = profile(provider, code);
  return { fileName: fileName ?? expectedGuideFileName(p), profile: p };
};
const errorCode = (result: { isErr(): boolean; error?: { code: string } }): InvalidExamCode | 'OK' => (result.isErr() ? (result.error?.code as InvalidExamCode) : 'OK');

describe('normalizeCertificationCode e expectedGuideFileName', () => {
  it('trims and uppercases the code', () => {
    expect(normalizeCertificationCode('  fic-01 ')).toBe('FIC-01');
  });
  it('names the file <provedor>-<codigo>.md in lowercase, with the provider coming from the profile', () => {
    expect(expectedGuideFileName(profile('Exemplo', 'FIC-01'))).toBe('exemplo-fic-01.md');
    expect(expectedGuideFileName(profile('Nuvem Fictícia', 'NF 200'))).toBe('nuvem-fict-cia-nf-200.md');
  });
});

describe('GuideRouter — um guia por código, o guia EXATO', () => {
  const first = entry('Exemplo', 'FIC-01');
  const second = entry('Exemplo', 'FIC-02');

  it('finds the guide by the certification code', () => {
    const router = GuideRouter.create([first, second]).getOrThrow();
    expect(router.find('FIC-01').getOrThrow()).toBe(first.profile);
    expect(router.size).toBe(2);
  });

  it('returns exactly the guide of the requested code, never another one', () => {
    const router = GuideRouter.create([first, second]).getOrThrow();
    expect(router.find('FIC-02').getOrThrow().props.certification.code).toBe('FIC-02');
    expect(router.find('FIC-02').getOrThrow()).not.toBe(first.profile);
  });

  it('finds with another case and with spaces around the code', () => {
    const router = GuideRouter.create([first]).getOrThrow();
    expect(router.find('fic-01').getOrThrow()).toBe(first.profile);
    expect(router.find('  FIC-01  ').getOrThrow()).toBe(first.profile);
  });

  it('answers CERTIFICATION_NOT_FOUND for a code with no guide, with the normalized code in the details', () => {
    const result = GuideRouter.create([first]).getOrThrow().find('nao-existe');
    expect(errorCode(result)).toBe('CERTIFICATION_NOT_FOUND');
    expect(result.isErr() && result.error.details).toEqual({ code: 'NAO-EXISTE' });
  });

  it('never returns a "similar" guide: a prefix or a partial code is not found', () => {
    const router = GuideRouter.create([first]).getOrThrow();
    expect(errorCode(router.find('FIC'))).toBe('CERTIFICATION_NOT_FOUND');
    expect(errorCode(router.find('FIC-011'))).toBe('CERTIFICATION_NOT_FOUND');
  });

  it.each([[''], ['   '], ['\n\t']])('answers INVALID_CERTIFICATION_CODE for the blank code %j', (code) => {
    expect(errorCode(GuideRouter.create([first]).getOrThrow().find(code))).toBe('INVALID_CERTIFICATION_CODE');
  });

  it.each([['../etc/passwd'], ['..%2f..%2fsecret'], ['FIC-01/../FIC-02'], ['C:\\windows']])('treats the code %j as a plain key: not found, nothing else', (code) => {
    expect(errorCode(GuideRouter.create([first]).getOrThrow().find(code))).toBe('CERTIFICATION_NOT_FOUND');
  });

  it('lists the profiles in a stable order by code, whatever the order of loading', () => {
    const router = GuideRouter.create([second, first]).getOrThrow();
    expect(router.list().map((p) => p.props.certification.code)).toEqual(['FIC-01', 'FIC-02']);
  });

  it('rejects two guides with the same code, naming both files', () => {
    const other = { ...entry('Exemplo', 'fic-01'), fileName: 'exemplo-fic-01.md' };
    const clash = { ...first, fileName: 'exemplo-fic-01.md' };
    const dup = entry('Exemplo', 'FIC-01', 'exemplo-fic-01.md');
    const result = GuideRouter.create([clash, { ...dup, profile: other.profile }]);
    expect(errorCode(result)).toBe('DUPLICATE_CERTIFICATION_CODE');
  });

  it('names the two files of a duplicated code in the error', () => {
    const a = entry('Exemplo', 'FIC-01');
    const b = { fileName: 'copia-exemplo-fic-01.md', profile: profile('Copia Exemplo', 'FIC-01') };
    const result = GuideRouter.create([a, b]);
    expect(errorCode(result)).toBe('DUPLICATE_CERTIFICATION_CODE');
    expect(result.isErr() && result.error.details).toEqual({ code: 'FIC-01', files: 'exemplo-fic-01.md, copia-exemplo-fic-01.md' });
  });

  it('rejects a file whose name does not match the provider and the code inside it (fic-01.md with code FIC-02)', () => {
    const result = GuideRouter.create([entry('Exemplo', 'FIC-02', 'fic-01.md')]);
    expect(errorCode(result)).toBe('FILENAME_CODE_MISMATCH');
    expect(result.isErr() && result.error.details).toEqual({ file: 'fic-01.md', expected: 'exemplo-fic-02.md' });
  });

  it('accepts the file name in another case (EXEMPLO-FIC-01.MD)', () => {
    expect(GuideRouter.create([entry('Exemplo', 'FIC-01', 'EXEMPLO-FIC-01.MD')]).isOk()).toBe(true);
  });

  it('an empty list of guides is a valid empty router', () => {
    const router = GuideRouter.create([]).getOrThrow();
    expect(router.size).toBe(0);
    expect(router.list()).toEqual([]);
    expect(errorCode(router.find('FIC-01'))).toBe('CERTIFICATION_NOT_FOUND');
  });
});
