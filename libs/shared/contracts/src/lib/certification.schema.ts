import { z } from 'zod';
import { nonBlankText } from './non-blank-text';

/**
 * Item da lista de certificações (GET /api/certifications): só o que identifica a prova e a versão do guia. Estrutura, nenhuma regra.
 * O perfil completo, com domínios e descrições, usa `ExamProfileSchema`.
 */
export const CertificationSummarySchema = z.object({
  code: nonBlankText,
  provider: nonBlankText,
  name: nonBlankText,
  guideVersion: nonBlankText,
});

export type CertificationSummary = z.infer<typeof CertificationSummarySchema>;
