import { Inject, Injectable } from '@nestjs/common';
import { ExamProfile, GuideRouter, type GuideEntry } from '@studyforge/quiz/domain';
import { err, ok, type Result } from '@studyforge/shared/domain';
import { GuideLoadFailedError } from './guide-load-failed.error';
import { GUIDE_SOURCE_TOKEN, type GuideLoadIssue, type GuideSource } from './guide-source.port';

/**
 * Carrega todos os guias e monta o roteador. Cada perfil passa pela validação do domínio (`ExamProfile.create`); o nome do arquivo e o código
 * únicos são conferidos pelo `GuideRouter`. Junta os problemas de TODOS os arquivos antes de falhar, para o admin corrigir tudo de uma vez.
 */
@Injectable()
export class LoadGuidesUseCase {
  constructor(@Inject(GUIDE_SOURCE_TOKEN) private readonly source: GuideSource) {}

  async execute(): Promise<Result<GuideRouter, GuideLoadFailedError>> {
    const entries = await this.source.loadAll();
    const issues: GuideLoadIssue[] = [];
    const valid: GuideEntry[] = [];

    for (const entry of entries) {
      if (entry.parsed.isErr()) {
        issues.push(...entry.parsed.error);
        continue;
      }
      const profile = ExamProfile.create(entry.parsed.value);
      if (profile.isErr()) {
        issues.push({ file: entry.fileName, line: 0, code: profile.error.code, message: profile.error.message });
        continue;
      }
      valid.push({ fileName: entry.fileName, profile: profile.value });
    }

    const router = GuideRouter.create(valid);
    if (router.isErr()) {
      issues.push({ file: String(router.error.details['file'] ?? router.error.details['files'] ?? ''), line: 0, code: router.error.code, message: router.error.message });
    }
    return issues.length > 0 || router.isErr() ? err(new GuideLoadFailedError(issues)) : ok(router.value);
  }
}
