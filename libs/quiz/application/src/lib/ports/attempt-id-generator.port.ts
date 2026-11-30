/** Gera o id de uma tentativa. Precisa ser IMPREVISÍVEL (UUID): enquanto não há autenticação (Marco 3.2), o id é a única barreira de acesso. */
export interface AttemptIdGenerator {
  generate(): string;
}

export const ATTEMPT_ID_GENERATOR_TOKEN = Symbol('AttemptIdGenerator');
