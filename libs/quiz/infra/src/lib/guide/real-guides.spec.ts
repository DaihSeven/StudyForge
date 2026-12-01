import { LoadGuidesUseCase } from '@studyforge/quiz/application';
import { readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { FileSystemGuideSource } from './file-system-guide.source';

/**
 * Rede de proteção da transcrição: TODOS os guias reais de docs/certificacoes precisam passar pelo parser e pela validação do perfil.
 * Com só o modelo na pasta, passa (zero guias). Quando o admin adicionar um guia, o CI o valida. Nenhum valor de prova real aparece aqui.
 */
const GUIDES_DIR = resolve(__dirname, '../../../../../../docs/certificacoes');

describe('guias reais de docs/certificacoes', () => {
  it('the guides directory exists in the repository', () => {
    expect(() => readdirSync(GUIDES_DIR)).not.toThrow();
  });

  it('every real guide is valid (format, weights adding up to 100, descriptions, origins) and the file name matches provider and code', async () => {
    const result = await new LoadGuidesUseCase(new FileSystemGuideSource(GUIDES_DIR)).execute();
    if (result.isErr()) {
      throw new Error(result.error.message);
    }
    const files = readdirSync(GUIDES_DIR).filter((name) => name.toLowerCase().endsWith('.md') && !['_modelo.md', 'readme.md'].includes(name.toLowerCase()));
    expect(result.value.size).toBe(files.length);
  });

  it('the template and the README are not loaded as guides', async () => {
    const entries = await new FileSystemGuideSource(GUIDES_DIR).loadAll();
    expect(entries.map((e) => e.fileName.toLowerCase())).not.toContain('_modelo.md');
    expect(entries.map((e) => e.fileName.toLowerCase())).not.toContain('readme.md');
    expect(join(GUIDES_DIR, '_modelo.md')).toContain('certificacoes');
  });
});
