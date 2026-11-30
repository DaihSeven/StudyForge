/** Relógio injetado: o domínio recebe o instante por parâmetro e nunca chama `Date`. */
export interface ExamClock {
  /** Milissegundos desde 1970. */
  nowMs(): number;
}

export const EXAM_CLOCK_TOKEN = Symbol('ExamClock');
