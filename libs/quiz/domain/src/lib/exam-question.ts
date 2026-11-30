import { err, ok, type Result } from '@studyforge/shared/domain';
import type { ExamProfile } from './exam-profile';
import { InvalidExamError } from './invalid-exam.error';
import type { QuestionFormat } from './question-format';

export interface ExamAlternativeProps {
  readonly letter: string;
  readonly text: string;
  readonly isCorrect: boolean;
}

export interface ExamQuestionProps {
  readonly id: string;
  readonly certificationCode: string;
  readonly domainId: string;
  readonly format: QuestionFormat;
  readonly statement: string;
  readonly alternatives: readonly ExamAlternativeProps[];
  readonly explanation: string;
}

const blank = (value: unknown): boolean => typeof value !== 'string' || value.trim() === '';
const expectedLetter = (index: number): string => String.fromCharCode(65 + index);

/** Questão de simulado, validada contra o perfil da prova. Alternativas na ordem original, explicação obrigatória. */
export class ExamQuestion {
  private constructor(readonly props: ExamQuestionProps) {}

  static create(props: ExamQuestionProps, profile: ExamProfile): Result<ExamQuestion, InvalidExamError> {
    const failure = validate(props, profile);
    if (failure) {
      return err(failure);
    }
    const frozen: ExamQuestionProps = Object.freeze({
      ...props,
      format: Object.freeze({ ...props.format }),
      alternatives: Object.freeze(props.alternatives.map((alternative) => Object.freeze({ ...alternative }))),
    });
    return ok(new ExamQuestion(frozen));
  }
}

function validate(props: ExamQuestionProps, profile: ExamProfile): InvalidExamError | null {
  if (props.certificationCode !== profile.props.certification.code) {
    return new InvalidExamError('WRONG_CERTIFICATION', `Question ${props.id} belongs to "${props.certificationCode}", not to this exam.`, { questionId: props.id });
  }
  if (!profile.domain(props.domainId)) {
    return new InvalidExamError('UNKNOWN_DOMAIN', `Domain "${props.domainId}" does not exist in this exam.`, { questionId: props.id, domainId: props.domainId });
  }
  if (!profile.hasFormat(props.format)) {
    return new InvalidExamError('FORMAT_NOT_IN_PROFILE', `Format ${props.format.alternatives}/${props.format.correct} is not offered by this exam.`, { questionId: props.id });
  }
  if (props.alternatives.length !== props.format.alternatives) {
    return new InvalidExamError('INVALID_ALTERNATIVE_COUNT', `Expected ${props.format.alternatives} alternatives, got ${props.alternatives.length}.`, { questionId: props.id });
  }
  if (props.alternatives.some((alternative, index) => alternative.letter !== expectedLetter(index))) {
    return new InvalidExamError('INVALID_ALTERNATIVE_LETTERS', 'Alternatives must be in the original order, A, B, C... with no repeated or skipped letter.', { questionId: props.id });
  }
  const correct = props.alternatives.filter((alternative) => alternative.isCorrect).length;
  if (correct !== props.format.correct) {
    return new InvalidExamError('INVALID_CORRECT_COUNT', `Expected ${props.format.correct} correct alternatives, got ${correct}.`, { questionId: props.id });
  }
  if (blank(props.statement)) {
    return new InvalidExamError('EMPTY_STATEMENT', 'Statement cannot be blank.', { questionId: props.id });
  }
  if (props.alternatives.some((alternative) => blank(alternative.text))) {
    return new InvalidExamError('EMPTY_ALTERNATIVE_TEXT', 'Alternative text cannot be blank.', { questionId: props.id });
  }
  if (blank(props.explanation)) {
    return new InvalidExamError('EXPLANATION_REQUIRED', 'Explanation is required.', { questionId: props.id });
  }
  return null;
}
