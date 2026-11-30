import { ExamProfileSchema, ExamQuestionSchema, type ExamProfile, type ExamQuestion } from '@studyforge/shared/contracts';
import fixtureJson from './fixtures/simulado-ficticio.json';

/**
 * TEMPORÁRIO (Fatia 1): fixture FICTÍCIO. `fictitious` e `notice` não são contrato de produto; o perfil
 * e as questões são validados pelos contratos Zod de `shared/contracts` (só estrutura). As regras de domínio
 * (pesos, cotas, tipo da questão no perfil...) ficam nos testes do fixture até a Fatia 3.
 */
export interface SimuladoFixture {
  readonly fictitious: boolean;
  readonly notice: string;
  readonly profile: ExamProfile;
  readonly questions: readonly ExamQuestion[];
}

export interface RawSimuladoFixture {
  readonly fictitious: boolean;
  readonly notice: string;
  readonly profile: unknown;
  readonly questions: readonly unknown[];
}

/** Valida a estrutura e devolve valores tipados. Lança `ZodError` se o fixture estiver malformado. */
export function parseSimuladoFixture(raw: RawSimuladoFixture): SimuladoFixture {
  return {
    fictitious: raw.fictitious,
    notice: raw.notice,
    profile: ExamProfileSchema.parse(raw.profile),
    questions: raw.questions.map((question) => ExamQuestionSchema.parse(question)),
  };
}

export const simuladoFixture = parseSimuladoFixture(fixtureJson);
