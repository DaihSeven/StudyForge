/**
 * Trava dos testes de integração (*.integration.spec.ts).
 *
 * Eles GRAVAM no banco de DATABASE_URL. No Codespace esse banco é o de desenvolvimento/demo, então só rodam quando
 * a variável explícita INTEGRATION_DB=true está ativa (o job "Integration (Postgres)" do CI a define, contra o service
 * container descartável). Fora disso, cada `describe` vira `describe.skip` e uma mensagem avisa o motivo.
 *
 * Usada em `setupFilesAfterEnv` de todo `jest.integration.config.cts`.
 */
const enabled = process.env.INTEGRATION_DB === 'true';

if (!enabled) {
  process.stderr.write(
    '\n[integração PULADA] INTEGRATION_DB não é "true": estes testes gravam no banco de DATABASE_URL e só rodam no CI ' +
      '(job "Integration (Postgres)"). Para rodar contra um Postgres DESCARTÁVEL seu: INTEGRATION_DB=true DATABASE_URL=<banco descartável> npx nx run <projeto>:test-integration\n\n',
  );
  const original = global.describe;
  const gated = (name, fn) => original.skip(`${name} [pulado: INTEGRATION_DB != true]`, fn);
  gated.skip = original.skip;
  gated.only = original.skip;
  gated.each = original.skip.each;
  global.describe = gated;
}
