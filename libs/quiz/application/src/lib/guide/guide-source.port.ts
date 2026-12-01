import type { ExamProfileProps } from '@studyforge/quiz/domain';
import type { Result } from '@studyforge/shared/domain';

/** Um problema de um guia (arquivo e linha; linha 0 = o arquivo todo). */
export interface GuideLoadIssue {
  readonly file: string;
  readonly line: number;
  readonly code: string;
  readonly message: string;
}

/** Um arquivo de guia já lido e traduzido do formato do arquivo: as propriedades do perfil, ou os problemas do arquivo. */
export interface GuideSourceEntry {
  readonly fileName: string;
  readonly parsed: Result<ExamProfileProps, readonly GuideLoadIssue[]>;
}

/**
 * De onde vêm os guias. O formato do arquivo (Markdown) é assunto da infra: a aplicação só recebe as propriedades do perfil
 * e a validação das regras fica no domínio (`ExamProfile.create`).
 */
export interface GuideSource {
  loadAll(): Promise<readonly GuideSourceEntry[]>;
}

export const GUIDE_SOURCE_TOKEN = Symbol('GuideSource');
