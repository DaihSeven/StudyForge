import fixtureJson from './fixtures/simulado-ficticio.json';
import type { SimuladoFixture } from './simulado-types';

/** TEMPORÁRIO (Fatia 1): fixture FICTÍCIO. Na Fatia 2 passa a ser validado por contratos Zod. */
export const simuladoFixture = fixtureJson as SimuladoFixture;
