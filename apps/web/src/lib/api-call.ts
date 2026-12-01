import { DomainShortageSchema, type DomainShortage } from '@studyforge/shared/contracts';
import type { ZodType } from 'zod';

export type ApiResult<T> =
  | { readonly ok: true; readonly data: T }
  | { readonly ok: false; readonly status: number; readonly code: string; readonly message: string; readonly shortages?: readonly DomainShortage[] };

export const UNAVAILABLE = 'Não foi possível falar com o servidor agora. Tente de novo em instantes.';

/**
 * Chamada HTTP comum dos clientes. Não tem regra de negócio: manda o que o aluno fez e valida cada resposta com os contratos de
 * `shared/contracts` (uma resposta fora do formato vira erro `INVALID_RESPONSE`, nunca dado solto na tela). Na recusa por falta de
 * questões no banco (409), a lista de domínios que faltam (`shortages`) volta junto, validada pelo contrato.
 */
export async function callApi<T>(fetchImpl: typeof fetch | undefined, endpoint: string, path: string, method: string, schema: ZodType<T>, body?: unknown): Promise<ApiResult<T>> {
  const doFetch = (input: string, init: RequestInit) => (fetchImpl ?? globalThis.fetch.bind(globalThis))(input, init);
  let response: Response;
  try {
    response = await doFetch(`${endpoint}${path}`, {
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
    const shortages = DomainShortageSchema.array().safeParse(payload?.shortages);
    return {
      ok: false,
      status: response.status,
      code: payload?.code ? code : response.status >= 500 ? 'API_UNAVAILABLE' : code,
      message,
      ...(shortages.success && shortages.data.length > 0 ? { shortages: shortages.data } : {}),
    };
  }
  const parsed = schema.safeParse(payload);
  return parsed.success
    ? { ok: true, data: parsed.data }
    : { ok: false, status: response.status, code: 'INVALID_RESPONSE', message: 'O servidor devolveu uma resposta em formato inesperado.' };
}
