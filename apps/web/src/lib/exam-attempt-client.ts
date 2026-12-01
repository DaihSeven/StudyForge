import {
  AttemptProgressSchema,
  ConfirmAnswerResponseSchema,
  ExamAttemptResultSchema,
  ExamAttemptViewSchema,
  type AttemptProgress,
  type ConfirmAnswerResponse,
  type ExamAttemptResult,
  type ExamAttemptView,
  type StartGeneralExamRequest,
} from '@studyforge/shared/contracts';
import { callApi, type ApiResult } from './api-call';

export type { ApiResult } from './api-call';

/** Rota relativa: o `next.config.js` repassa para a API (rewrites), então não há CORS. */
export const EXAM_ATTEMPTS_ENDPOINT = '/api/exam-attempts';

export interface ExamAttemptClient {
  /** Simulado geral: a certificação, o tamanho (um dos tamanhos do perfil) e o modo. Quem valida e sorteia é o servidor. */
  start(request: StartGeneralExamRequest): Promise<ApiResult<ExamAttemptView>>;
  read(attemptId: string): Promise<ApiResult<ExamAttemptView>>;
  select(attemptId: string, questionId: string, letter: string): Promise<ApiResult<AttemptProgress>>;
  confirm(attemptId: string, questionId: string): Promise<ApiResult<ConfirmAnswerResponse>>;
  finish(attemptId: string): Promise<ApiResult<ExamAttemptResult>>;
  result(attemptId: string): Promise<ApiResult<ExamAttemptResult>>;
}

/** Cliente HTTP da tentativa. Sem regra de negócio (ver `callApi`). */
export function createExamAttemptClient(fetchImpl?: typeof fetch): ExamAttemptClient {
  const call = <T>(path: string, method: string, schema: Parameters<typeof callApi<T>>[4], body?: unknown) => callApi(fetchImpl, EXAM_ATTEMPTS_ENDPOINT, path, method, schema, body);
  const id = (attemptId: string) => `/${encodeURIComponent(attemptId)}`;
  return {
    start: (request) => call('', 'POST', ExamAttemptViewSchema, request),
    read: (attemptId) => call(id(attemptId), 'GET', ExamAttemptViewSchema),
    select: (attemptId, questionId, letter) => call(`${id(attemptId)}/answers`, 'PUT', AttemptProgressSchema, { questionId, letter }),
    confirm: (attemptId, questionId) => call(`${id(attemptId)}/confirmations`, 'POST', ConfirmAnswerResponseSchema, { questionId }),
    finish: (attemptId) => call(`${id(attemptId)}/finish`, 'POST', ExamAttemptResultSchema),
    result: (attemptId) => call(`${id(attemptId)}/result`, 'GET', ExamAttemptResultSchema),
  };
}
