import { err, ok, type Result } from '@studyforge/shared/domain';
import { InvalidExamError } from './invalid-exam.error';

/** Formato de questão de um perfil: quantas alternativas e quantas corretas. Nenhum valor é fixo no código. */
export interface QuestionFormat {
  readonly alternatives: number;
  readonly correct: number;
}

/** Letras A a Z: o teto de alternativas por questão. */
export const MAX_ALTERNATIVES = 26;

export function createQuestionFormat(props: QuestionFormat): Result<QuestionFormat, InvalidExamError> {
  const { alternatives, correct } = props;
  const valid =
    Number.isInteger(alternatives) && Number.isInteger(correct) && alternatives >= 2 && alternatives <= MAX_ALTERNATIVES && correct >= 1 && correct < alternatives;
  if (!valid) {
    return err(
      new InvalidExamError('INVALID_QUESTION_FORMAT', `Question format needs 2..${MAX_ALTERNATIVES} alternatives and 1 <= correct < alternatives, got ${alternatives}/${correct}.`, {
        alternatives,
        correct,
      }),
    );
  }
  return ok(Object.freeze({ alternatives, correct }));
}

export function sameFormat(a: QuestionFormat, b: QuestionFormat): boolean {
  return a.alternatives === b.alternatives && a.correct === b.correct;
}
