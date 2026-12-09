/** Testes de integração: gravam no banco de `DATABASE_URL` (carregado do `.env`). */
module.exports = {
  displayName: 'shared-prisma-integration',
  preset: '../../../jest.preset.js',
  testEnvironment: 'node',
  testMatch: ['<rootDir>/src/**/*.integration.spec.ts'],
  setupFiles: ['dotenv/config'],
  // Trava: só roda com INTEGRATION_DB=true (ver jest.integration-gate.js na raiz).
  setupFilesAfterEnv: ['<rootDir>/../../../jest.integration-gate.js'],
  transform: {
    '^.+\\.[tj]s$': ['ts-jest', { tsconfig: '<rootDir>/tsconfig.spec.json' }]
  },
  moduleFileExtensions: ['ts', 'js', 'html'],
  testTimeout: 30000,
};
