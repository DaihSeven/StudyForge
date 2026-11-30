import { z } from 'zod';
import { ExamQuestionTypeSchema } from './exam-profile.schema';
import { nonBlankText } from './non-blank-text';

/**
 * Questão de simulado (docs/REGRAS_DO_PRODUTO.md, seção 6). Valida só ESTRUTURA. Que o domínio e a
 * certificação existam no perfil, que `type` seja um tipo do perfil, que o número de alternativas e de
 * corretas bata com `type` e que as letras estejam em ordem são regras de domínio (quiz/domain, Fatia 3).
 */

export const ExamAlternativeSchema = z.object({
  /** Uma letra maiúscula. A sequência A, B, C... é regra de domínio. */
  letter: z.string().regex(/^[A-Z]$/, 'Letter must be a single uppercase letter.'),
  text: nonBlankText,
  isCorrect: z.boolean(),
});

export const ExamQuestionSchema = z.object({
  id: nonBlankText,
  certificationCode: nonBlankText,
  domainId: nonBlankText,
  /** Formato da questão: precisa corresponder a um tipo do perfil (regra de domínio). */
  type: ExamQuestionTypeSchema,
  statement: nonBlankText,
  /** As alternativas corretas são as marcadas com `isCorrect`. */
  alternatives: z.array(ExamAlternativeSchema).min(1),
  /** Obrigatória: questão sem explicação não é aprovada (REGRAS 6, invariante 4). */
  explanation: z.string('Explanation is required.').refine((value) => value.trim() !== '', 'Explanation cannot be blank.'),
});

export type ExamAlternative = z.infer<typeof ExamAlternativeSchema>;
export type ExamQuestion = z.infer<typeof ExamQuestionSchema>;
