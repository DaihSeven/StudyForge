import { z } from 'zod';
import { ExamAnswersSchema, ExamDomainResultSchema, ExamModeSchema } from './exam-attempt.schema';
import { ExamAlternativeSchema } from './exam-question.schema';
import { ExamQuestionTypeSchema } from './exam-profile.schema';
import { nonBlankText } from './non-blank-text';

/**
 * Contratos HTTP da tentativa de simulado (Fatia 3): o que a API recebe e devolve. Só estrutura, nenhuma regra.
 * A questão que vai para o navegador (`ExamQuestionViewSchema`) NÃO tem `isCorrect` nem `explanation`, e é `strict`:
 * o gabarito e a explicação só saem no momento certo (feedback do estudo ou resultado), nunca junto com a questão
 * (REGRAS_DO_PRODUTO, seção 9).
 */

const letter = ExamAlternativeSchema.shape.letter;
const epochMs = z.number().int().min(0);

export const AttemptStatusSchema = z.enum(['ANSWERING', 'FINISHED']);

export const ExamQuestionViewSchema = z.strictObject({
  id: nonBlankText,
  domainId: nonBlankText,
  /** `correct` é quantas letras o aluno deve marcar; não diz quais. */
  format: ExamQuestionTypeSchema,
  statement: nonBlankText,
  alternatives: z.array(z.strictObject({ letter, text: nonBlankText })).min(1),
});

/** Andamento da tentativa. `serverNow` e `deadlineAt` permitem ao cronômetro da tela contar sem confiar no relógio do navegador. */
export const AttemptProgressSchema = z.object({
  status: AttemptStatusSchema,
  answers: ExamAnswersSchema,
  /** Estudo: ids das questões com feedback dado (resposta travada). */
  confirmed: z.array(nonBlankText),
  /** Estudo: índice da questão atual. Prova: 0. */
  currentIndex: z.number().int().min(0),
  /** Só na prova, em milissegundos desde 1970. */
  deadlineAt: epochMs.nullable(),
  serverNow: epochMs,
});

export const ExamAttemptViewSchema = z.object({
  attemptId: nonBlankText,
  mode: ExamModeSchema,
  certification: z.object({ provider: nonBlankText, name: nonBlankText, code: nonBlankText }),
  guideVersion: nonBlankText,
  /** Duração da prova já escalada pelo tamanho do simulado, em minutos. */
  durationMinutes: z.number().int().min(1),
  /** Nome de cada domínio, para a tela mostrar o domínio da questão. */
  domains: z.array(z.object({ id: nonBlankText, name: nonBlankText })).min(1),
  questions: z.array(ExamQuestionViewSchema).min(1),
  progress: AttemptProgressSchema,
});

export const StartExamAttemptRequestSchema = z.object({ mode: ExamModeSchema });
/** Início do simulado geral: a certificação, o tamanho (um dos tamanhos do perfil; quais, é regra de domínio) e o modo. */
export const StartGeneralExamRequestSchema = z.object({ certificationCode: nonBlankText, size: z.number().int().min(1), mode: ExamModeSchema });
/** Domínio sem questões suficientes no banco geral, como vai na resposta 409 de recusa. */
export const DomainShortageSchema = z.object({
  domainId: nonBlankText,
  domainName: nonBlankText,
  quota: z.number().int().min(0),
  available: z.number().int().min(0),
  missing: z.number().int().min(1),
});
export const SelectAnswerRequestSchema = z.object({ questionId: nonBlankText, letter });
export const ConfirmAnswerRequestSchema = z.object({ questionId: nonBlankText });

export const QuestionFeedbackSchema = z.object({
  questionId: nonBlankText,
  isCorrect: z.boolean(),
  correctLetters: z.array(letter).min(1),
  explanation: nonBlankText,
});

export const ConfirmAnswerResponseSchema = z.object({
  progress: AttemptProgressSchema,
  feedback: QuestionFeedbackSchema,
});

export const ReviewItemSchema = QuestionFeedbackSchema.extend({ selectedLetters: z.array(letter) });

/**
 * Resultado da tentativa finalizada. No estudo, `passed`, `passingScorePercent` e `review` são nulos (o feedback veio a cada resposta);
 * na prova, trazem a aprovação, a nota de corte e todas as explicações (REGRAS_DO_PRODUTO, seção 9).
 */
export const ExamAttemptResultSchema = z.object({
  mode: ExamModeSchema,
  finishedBy: z.enum(['USER', 'TIMEOUT']),
  correct: z.number().int().min(0),
  total: z.number().int().min(0),
  percent: z.number().int().min(0).max(100),
  passed: z.boolean().nullable(),
  /** Nota de corte da prova, em percentual, mostrada junto com o veredito. Nula no estudo. A faixa 1..100 é regra de domínio. */
  passingScorePercent: z.number().int().min(0).max(100).nullable(),
  /** Pontuação oficial de aprovação do guia (texto livre, ex.: "700 de 1.000") e o nome do provedor, mostrados ao lado da nota de corte. Nulos no estudo; a pontuação também quando o guia não a traz. */
  officialPassingScore: nonBlankText.nullable(),
  certificationProvider: nonBlankText.nullable(),
  byDomain: z.array(ExamDomainResultSchema),
  review: z.array(ReviewItemSchema).nullable(),
});

export type AttemptStatus = z.infer<typeof AttemptStatusSchema>;
export type ExamQuestionView = z.infer<typeof ExamQuestionViewSchema>;
export type AttemptProgress = z.infer<typeof AttemptProgressSchema>;
export type ExamAttemptView = z.infer<typeof ExamAttemptViewSchema>;
export type StartExamAttemptRequest = z.infer<typeof StartExamAttemptRequestSchema>;
export type StartGeneralExamRequest = z.infer<typeof StartGeneralExamRequestSchema>;
export type DomainShortage = z.infer<typeof DomainShortageSchema>;
export type SelectAnswerRequest = z.infer<typeof SelectAnswerRequestSchema>;
export type ConfirmAnswerRequest = z.infer<typeof ConfirmAnswerRequestSchema>;
export type QuestionFeedback = z.infer<typeof QuestionFeedbackSchema>;
export type ConfirmAnswerResponse = z.infer<typeof ConfirmAnswerResponseSchema>;
export type ReviewItem = z.infer<typeof ReviewItemSchema>;
export type ExamAttemptResult = z.infer<typeof ExamAttemptResultSchema>;
