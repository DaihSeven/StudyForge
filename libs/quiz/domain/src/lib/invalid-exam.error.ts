import { DomainError } from '@studyforge/shared/domain';

export type InvalidExamCode =
  // perfil
  | 'EMPTY_TEXT'
  | 'INVALID_TOTAL_QUESTIONS'
  | 'INVALID_EXAM_SIZE'
  | 'INVALID_DURATION'
  | 'INVALID_PASSING_SCORE'
  | 'NO_DOMAINS'
  | 'DUPLICATE_DOMAIN_ID'
  | 'INVALID_DOMAIN_WEIGHT'
  | 'INVALID_WEIGHTS_SUM'
  | 'NO_QUESTION_FORMATS'
  | 'INVALID_QUESTION_FORMAT'
  | 'DUPLICATE_QUESTION_FORMAT'
  // questão
  | 'WRONG_CERTIFICATION'
  | 'UNKNOWN_DOMAIN'
  | 'FORMAT_NOT_IN_PROFILE'
  | 'INVALID_ALTERNATIVE_COUNT'
  | 'INVALID_ALTERNATIVE_LETTERS'
  | 'INVALID_CORRECT_COUNT'
  | 'EMPTY_STATEMENT'
  | 'EMPTY_ALTERNATIVE_TEXT'
  | 'EXPLANATION_REQUIRED'
  // composição, cotas e tempo
  | 'DUPLICATE_QUESTION_ID'
  | 'SIZE_NOT_OFFERED'
  | 'SIZE_ABOVE_EXAM_TOTAL'
  | 'INSUFFICIENT_DOMAIN_QUESTIONS'
  | 'INVALID_QUOTA_INPUT'
  | 'INVALID_DURATION_INPUT'
  | 'EMPTY_EXAM'
  | 'DOMAIN_QUOTA_MISMATCH'
  // tentativa
  | 'INVALID_MODE'
  | 'STUDENT_REQUIRED'
  | 'ORGANIZATION_REQUIRED'
  | 'GENERAL_ATTEMPT_WITH_ORGANIZATION'
  | 'INVALID_TIME'
  | 'INVALID_ATTEMPT_STATE'
  | 'ATTEMPT_FINISHED'
  | 'ATTEMPT_NOT_FINISHED'
  | 'DEADLINE_PASSED'
  | 'UNKNOWN_QUESTION'
  | 'UNKNOWN_LETTER'
  | 'QUESTION_LOCKED'
  | 'NOT_CURRENT_QUESTION'
  | 'WRONG_ANSWER_COUNT'
  | 'NOT_STUDY_MODE'
  | 'STUDY_INCOMPLETE'
  | 'FEEDBACK_NOT_AVAILABLE'
  // guias e roteador
  | 'CERTIFICATION_NOT_FOUND'
  | 'INVALID_CERTIFICATION_CODE'
  | 'DUPLICATE_CERTIFICATION_CODE'
  | 'FILENAME_CODE_MISMATCH';

/** Erro de uma regra do núcleo de simulado. O `code` é o contrato estável; `details` ajuda quem mostra o erro (ex.: qual domínio falta). */
export class InvalidExamError extends DomainError<InvalidExamCode> {
  constructor(
    code: InvalidExamCode,
    message: string,
    readonly details: Readonly<Record<string, string | number>> = {},
  ) {
    super(code, message);
  }
}
