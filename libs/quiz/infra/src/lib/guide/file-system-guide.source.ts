import type { GuideLoadIssue, GuideSource, GuideSourceEntry } from '@studyforge/quiz/application';
import { err, ok } from '@studyforge/shared/domain';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parseGuideMarkdown } from './markdown-guide.parser';

/** Arquivos da pasta de guias que NÃO são guias: o modelo vazio e o README. Outras extensões também são ignoradas. */
const NOT_GUIDES = new Set(['_modelo.md', 'readme.md']);

/** A pasta de guias não existe ou não pode ser lida: a API não sobe (uma cópia esquecida não pode passar despercebida). */
export class GuideDirectoryError extends Error {
  constructor(readonly directory: string, cause: unknown) {
    super(`Cannot read the guides directory "${directory}": ${cause instanceof Error ? cause.message : String(cause)}. Set GUIDES_DIR or copy docs/certificacoes to it.`);
    this.name = 'GuideDirectoryError';
  }
}

/** Lê os guias (*.md) de uma pasta e traduz cada um com o parser de Markdown. Ordem estável pelo nome do arquivo. */
export class FileSystemGuideSource implements GuideSource {
  constructor(private readonly directory: string) {}

  async loadAll(): Promise<readonly GuideSourceEntry[]> {
    let names: string[];
    try {
      const items = await readdir(this.directory, { withFileTypes: true });
      names = items.filter((item) => item.isFile()).map((item) => item.name);
    } catch (error) {
      throw new GuideDirectoryError(this.directory, error);
    }
    const guideFiles = names.filter((name) => name.toLowerCase().endsWith('.md') && !NOT_GUIDES.has(name.toLowerCase())).sort();

    const entries: GuideSourceEntry[] = [];
    for (const fileName of guideFiles) {
      let content: string;
      try {
        content = await readFile(join(this.directory, fileName), 'utf8');
      } catch (error) {
        const issue: GuideLoadIssue = { file: fileName, line: 0, code: 'UNREADABLE_FILE', message: `Cannot read the file: ${error instanceof Error ? error.message : String(error)}` };
        entries.push({ fileName, parsed: err([issue]) });
        continue;
      }
      const parsed = parseGuideMarkdown(fileName, content);
      entries.push({ fileName, parsed: parsed.isOk() ? ok(parsed.value.profile) : err(parsed.error.map((issue) => ({ ...issue }))) });
    }
    return entries;
  }
}
