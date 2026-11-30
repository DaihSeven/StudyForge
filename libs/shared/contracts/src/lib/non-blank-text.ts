import { z } from 'zod';

/** Texto obrigatório: rejeita "" e só espaços. É formato, não regra de domínio. */
export const nonBlankText = z.string().refine((value) => value.trim() !== '', 'Text cannot be blank.');
