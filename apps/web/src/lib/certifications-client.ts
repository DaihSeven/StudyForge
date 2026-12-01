import { CertificationSummarySchema, ExamProfileSchema, type CertificationSummary, type ExamProfile } from '@studyforge/shared/contracts';
import { z } from 'zod';
import { callApi, type ApiResult } from './api-call';

/** Rota relativa, repassada para a API pelo `next.config.js`. Só leitura: os guias vêm do repositório, não da tela. */
export const CERTIFICATIONS_ENDPOINT = '/api/certifications';

export interface CertificationsClient {
  list(): Promise<ApiResult<CertificationSummary[]>>;
  /** O perfil da certificação: de onde vêm os tamanhos do simulado, nunca fixos na tela. */
  profile(code: string): Promise<ApiResult<ExamProfile>>;
}

export function createCertificationsClient(fetchImpl?: typeof fetch): CertificationsClient {
  return {
    list: () => callApi(fetchImpl, CERTIFICATIONS_ENDPOINT, '', 'GET', z.array(CertificationSummarySchema)),
    profile: (code) => callApi(fetchImpl, CERTIFICATIONS_ENDPOINT, `/${encodeURIComponent(code)}`, 'GET', ExamProfileSchema),
  };
}
