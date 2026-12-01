import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';

interface AssetEntry {
  input: string;
  glob: string;
  output: string;
  ignore?: string[];
}

/**
 * O build da API copia os guias de docs/certificacoes para dist/apps/api/guias (a API lê de lá em produção; ler docs/ não funcionaria).
 * Este teste confere a configuração; o resultado do build real foi conferido à mão (ver o log). O modelo e o README vão junto de propósito:
 * garantem que a pasta exista mesmo sem nenhum guia, e o carregador (`FileSystemGuideSource`) os ignora.
 */
describe('empacotamento dos guias no build da API', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const config = require('../../webpack.config.js') as { plugins: { options?: { assets?: unknown[] } }[] };
  // o plugin normaliza as entradas (caminhos absolutos)
  const assets = (config.plugins[0].options?.assets ?? []) as AssetEntry[];
  const guides = assets.find((asset) => asset.output === 'guias');

  it('copies docs/certificacoes/*.md to the guias/ folder of the build', () => {
    expect(guides).toBeDefined();
    expect(guides?.glob).toBe('*.md');
    expect(resolve(guides?.input ?? '')).toBe(resolve(__dirname, '../../../../docs/certificacoes'));
    expect(readdirSync(guides?.input ?? '').includes('_modelo.md')).toBe(true);
  });

  it('copies the README too, so the guias/ folder ALWAYS exists in the build even with zero guides (the loader ignores README.md and _modelo.md)', () => {
    expect(guides?.ignore ?? []).not.toContain('README.md');
    expect(readdirSync(guides?.input ?? '').includes('README.md')).toBe(true);
  });

  it('keeps copying the regular assets of the API', () => {
    expect(assets.find((asset) => asset.output === 'assets')?.input).toBe(resolve(__dirname, '../assets'));
  });
});
