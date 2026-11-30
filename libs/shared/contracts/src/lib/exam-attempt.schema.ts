import { z } from 'zod';
import { ExamAlternativeSchema } from './exam-question.schema';
import { nonBlankText } from './non-blank-text';

/**
 * Modo, respostas e resultado de um simulado (docs/REGRAS_DO_PRODUTO.md, seções 9 e 10). Valida só
 * ESTRUTURA. A aritmética entre os campos (acertos <= total, soma por domínio, arredondamento, aprovação)
 * é regra de domínio e fica na pontuação, hoje temporária no web e depois em quiz/domain (Fatia 3).
 */

export const ExamModeSchema = z.enum(['STUDY', 'EXAM']);

/** Letras marcadas por id de questão. Questão ausente = em branco. */
export const ExamAnswersSchema = z.record(z.string(), z.array(ExamAlternativeSchema.shape.letter));

/** Percentual: inteiro de 0 a 100. */
const percent = z.number().int().min(0).max(100);
const count = z.number().int().min(0);

export const ExamDomainResultSchema = z.object({
  domainId: nonBlankText,
  name: nonBlankText,
  correct: count,
  total: count,
  /** Arredondado, só para exibir. */
  percent,
});

export const ExamResultSchema = z.object({
  correct: count,
  total: count,
  /** Arredondado, só para exibir. A aprovação nunca usa este valor. */
  percent,
  passed: z.boolean(),
  byDomain: z.array(ExamDomainResultSchema),
});

export type ExamMode = z.infer<typeof ExamModeSchema>;
export type ExamAnswers = z.infer<typeof ExamAnswersSchema>;
export type ExamDomainResult = z.infer<typeof ExamDomainResultSchema>;
export type ExamResult = z.infer<typeof ExamResultSchema>;
