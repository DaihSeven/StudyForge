module.exports = {
  displayName: 'api',
  preset: '../../jest.preset.js',
  testEnvironment: 'node',
  transform: {
    '^.+\\.[tj]s$': ['ts-jest', { tsconfig: '<rootDir>/tsconfig.spec.json' }]
  },
  moduleFileExtensions: ['ts', 'js', 'html'],
  collectCoverageFrom: [
    'src/**/*.{ts,tsx}',
    '!src/**/*.spec.*',
    '!src/**/*.integration.spec.*',
    '!src/**/index.ts',
    '!src/**/*.module.ts',
    '!src/**/main.ts',
    // CLI de carga do banco geral: só liga o contexto de DI ao runLoadBank (a lógica e o parsing são testados em quiz-infra e quiz-application)
    '!src/load-bank.ts',
    '!src/**/dto/**',
    '!src/**/generated/**',
    '!src/**/*.d.ts'
  ],
  coverageThreshold: {
    global: { statements: 80, branches: 80, functions: 80, lines: 80 }
  },
  coverageDirectory: '../../coverage/apps/api'
};
