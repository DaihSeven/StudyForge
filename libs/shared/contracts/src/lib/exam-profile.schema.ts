import { z } from 'zod';
import { nonBlankText } from './non-blank-text';

/**
 * Perfil da prova (docs/REGRAS_DO_PRODUTO.md, seção 5). Estes schemas validam só ESTRUTURA: campos,
 * tipos, obrigatoriedade e faixas do tipo "percentual". Regras como "pesos somam 100", "tamanho do
 * simulado está em examSizes" e "nota de corte entre 1 e 100" são de domínio (quiz/domain, Fatia 3).
 * O formato das questões é configuração do perfil: nenhum número de alternativas ou de corretas é fixo aqui.
 */

/** Um tipo de questão do perfil: quantas alternativas e quantas corretas. */
export const ExamQuestionTypeSchema = z.object({
  alternatives: z.number().int().min(1),
  correct: z.number().int().min(1),
});

export const ExamDomainSchema = z.object({
  id: nonBlankText,
  name: nonBlankText,
  /** Descrição do conteúdo do domínio, transcrita do guia oficial. */
  description: nonBlankText,
  /** Percentual do domínio: inteiro de 0 a 100. A soma dos domínios é regra de domínio. */
  weightPercent: z.number().int().min(0).max(100),
});

export const ExamProfileSchema = z.object({
  certification: z.object({ provider: nonBlankText, name: nonBlankText, code: nonBlankText }),
  /** Versão do guia oficial transcrito. */
  guideVersion: nonBlankText,
  /** Número de questões da prova REAL. */
  totalQuestions: z.number().int().min(1),
  /** Tamanhos oferecidos no simulado geral (ex.: 25 e 65). */
  examSizes: z.array(z.number().int().min(1)).min(1),
  domains: z.array(ExamDomainSchema).min(1),
  questionTypes: z.array(ExamQuestionTypeSchema).min(1),
  /** Duração da prova real, em minutos. */
  durationMinutes: z.number().int().min(1),
  /** Nota de corte em percentual. A faixa 1..100 é regra de domínio. */
  passingScorePercent: z.number().int(),
  /** Pontuação oficial de aprovação, texto livre do guia (ex.: "700 de 1.000"), mostrada ao lado da nota de corte em percentual. */
  officialPassingScore: nonBlankText.optional(),
});

export type ExamQuestionType = z.infer<typeof ExamQuestionTypeSchema>;
export type ExamDomain = z.infer<typeof ExamDomainSchema>;
export type ExamProfile = z.infer<typeof ExamProfileSchema>;
