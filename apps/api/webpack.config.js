const { NxAppWebpackPlugin } = require('@nx/webpack/app-plugin');
const { join } = require('path');

module.exports = {
  output: {
    path: join(__dirname, '../../dist/apps/api'),
    clean: true,
    ...(process.env.NODE_ENV !== 'production' && {
      devtoolModuleFilenameTemplate: '[absolute-resource-path]',
    }),
  },
  plugins: [
    new NxAppWebpackPlugin({
      target: 'node',
      compiler: 'tsc',
      main: './src/main.ts',
      // CLI de carga do banco geral (admin): dist/apps/api/load-bank.js
      additionalEntryPoints: [{ entryName: 'load-bank', entryPath: './src/load-bank.ts' }],
      tsConfig: './tsconfig.app.json',
      assets: [
        "./src/assets",
        // Guias de certificação: a API os lê de dist/apps/api/guias na subida (docs/ não vai para a produção). O README vai junto de propósito: garante que a
        // pasta exista mesmo sem nenhum guia; o carregador ignora README.md e _modelo.md.
        { input: "../../docs/certificacoes", glob: "*.md", output: "guias" },
      ],
      optimization: false,
      outputHashing: 'none',
      generatePackageJson: true,
      sourceMap: true,
    })
  ],
};
