import {
  AttemptProgressSchema,
  ConfirmAnswerResponseSchema,
  ExamAttemptResultSchema,
  ExamAttemptViewSchema,
  type AttemptProgress,
  type ConfirmAnswerResponse,
  type ExamAttemptResult,
  type ExamAttemptView,
  type ExamMode,
} from '@studyforge/shared/contracts';
import type { ZodType } from 'zod';

/** Rota relativa: o `next.config.js` repassa para a API (rewrites), então não há CORS. */
export const EXAM_ATTEMPTS_ENDPOINT = '/api/exam-attempts';

export type ApiResult<T> = { readonly ok: true; readonly data: T } | { readonly ok: false; readonly status: number; readonly code: string; readonly message: string };

const UNAVAILABLE = 'Não foi possível falar com o servidor agora. Tente de novo em instantes.';

export interface ExamAttemptClient {
  start(mode: ExamMode): Promise<ApiResult<ExamAttemptView>>;
  read(attemptId: string): Promise<ApiResult<ExamAttemptView>>;
  select(attemptId: string, questionId: string, letter: string): Promise<ApiResult<AttemptProgress>>;
  confirm(attemptId: string, questionId: string): Promise<ApiResult<ConfirmAnswerResponse>>;
  finish(attemptId: string): Promise<ApiResult<ExamAttemptResult>>;
  result(attemptId: string): Promise<ApiResult<ExamAttemptResult>>;
}

/**
 * Cliente HTTP da tentativa. Não tem regra de negócio: manda o que o aluno fez e valida cada resposta com os contratos
 * de `shared/contracts` (uma resposta fora do formato vira erro `INVALID_RESPONSE`, nunca dado solto na tela).
 */
export function createExamAttemptClient(fetchImpl?: typeof fetch): ExamAttemptClient {
  const doFetch = (input: string, init: RequestInit) => (fetchImpl ?? globalThis.fetch.bind(globalThis))(input, init);

  async function call<T>(path: string, method: string, schema: ZodType<T>, body?: unknown): Promise<ApiResult<T>> {
    let response: Response;
    try {
      response = await doFetch(`${EXAM_ATTEMPTS_ENDPOINT}${path}`, {
        method,
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch {
      return { ok: false, status: 0, code: 'API_UNAVAILABLE', message: UNAVAILABLE };
    }
    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      const code = typeof payload?.code === 'string' ? payload.code : `HTTP_${response.status}`;
      // 5xx sem o JSON da API: quem respondeu foi o proxy do Next (a API não foi alcançada).
      const message = typeof payload?.message === 'string' ? payload.message : response.status >= 500 ? UNAVAILABLE : `O servidor respondeu com erro (HTTP ${response.status}).`;
      return { ok: false, status: response.status, code: payload?.code ? code : response.status >= 500 ? 'API_UNAVAILABLE' : code, message };
    }
    const parsed = schema.safeParse(payload);
    return parsed.success
      ? { ok: true, data: parsed.data }
      : { ok: false, status: response.status, code: 'INVALID_RESPONSE', message: 'O servidor devolveu uma resposta em formato inesperado.' };
  }

  const id = (attemptId: string) => `/${encodeURIComponent(attemptId)}`;
  return {
    start: (mode) => call('', 'POST', ExamAttemptViewSchema, { mode }),
    read: (attemptId) => call(id(attemptId), 'GET', ExamAttemptViewSchema),
    select: (attemptId, questionId, letter) => call(`${id(attemptId)}/answers`, 'PUT', AttemptProgressSchema, { questionId, letter }),
    confirm: (attemptId, questionId) => call(`${id(attemptId)}/confirmations`, 'POST', ConfirmAnswerResponseSchema, { questionId }),
    finish: (attemptId) => call(`${id(attemptId)}/finish`, 'POST', ExamAttemptResultSchema),
    result: (attemptId) => call(`${id(attemptId)}/result`, 'GET', ExamAttemptResultSchema),
  };
}
