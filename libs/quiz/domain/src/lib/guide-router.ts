import { err, ok, type Result } from '@studyforge/shared/domain';
import type { ExamProfile } from './exam-profile';
import { InvalidExamError } from './invalid-exam.error';

export interface GuideEntry {
  /** Nome do arquivo do guia, com extensão (ex.: `aws-clf-c02.md`). */
  readonly fileName: string;
  readonly profile: ExamProfile;
}

/** Normaliza o código da certificação para busca: sem espaços nas pontas e em maiúsculas. */
export function normalizeCertificationCode(code: string): string {
  return typeof code === 'string' ? code.trim().toUpperCase() : '';
}

const slug = (text: string) => text.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

/** Nome de arquivo esperado para um guia: `<provedor>-<codigo>.md`, em minúsculas (ex.: `aws-clf-c02.md`). */
export function expectedGuideFileName(profile: ExamProfile): string {
  const { provider, code } = profile.props.certification;
  return `${slug(provider)}-${slug(code)}.md`;
}

/**
 * Roteador de guias (REGRAS_DO_PRODUTO, seção 5): seleciona o guia EXATO pelo código da certificação. Um guia por código;
 * o nome do arquivo precisa bater com o provedor e o código do perfil. A busca é só em memória: o código recebido nunca vira caminho de arquivo.
 */
export class GuideRouter {
  private constructor(private readonly byCode: ReadonlyMap<string, ExamProfile>) {}

  static create(entries: readonly GuideEntry[]): Result<GuideRouter, InvalidExamError> {
    const byCode = new Map<string, { profile: ExamProfile; fileName: string }>();
    for (const entry of entries) {
      const expected = expectedGuideFileName(entry.profile);
      if (entry.fileName.toLowerCase() !== expected) {
        return err(
          new InvalidExamError('FILENAME_CODE_MISMATCH', `Guide file "${entry.fileName}" must be named "${expected}" for ${entry.profile.props.certification.code}.`, {
            file: entry.fileName,
            expected,
          }),
        );
      }
      const key = normalizeCertificationCode(entry.profile.props.certification.code);
      const previous = byCode.get(key);
      if (previous) {
        return err(
          new InvalidExamError('DUPLICATE_CERTIFICATION_CODE', `Certification code "${key}" appears in two guides: ${previous.fileName} and ${entry.fileName}.`, {
            code: key,
            files: `${previous.fileName}, ${entry.fileName}`,
          }),
        );
      }
      byCode.set(key, { profile: entry.profile, fileName: entry.fileName });
    }
    return ok(new GuideRouter(new Map([...byCode].map(([key, value]) => [key, value.profile]))));
  }

  get size(): number {
    return this.byCode.size;
  }

  /** O perfil do guia da certificação, ou erro: código em branco, ou nenhum guia com esse código. */
  find(code: string): Result<ExamProfile, InvalidExamError> {
    const key = normalizeCertificationCode(code);
    if (key === '') {
      return err(new InvalidExamError('INVALID_CERTIFICATION_CODE', 'The certification code cannot be blank.'));
    }
    const profile = this.byCode.get(key);
    return profile ? ok(profile) : err(new InvalidExamError('CERTIFICATION_NOT_FOUND', `No guide for the certification "${key}".`, { code: key }));
  }

  /** Todos os perfis carregados, em ordem estável pelo código. */
  list(): readonly ExamProfile[] {
    return [...this.byCode].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([, profile]) => profile);
  }
}
