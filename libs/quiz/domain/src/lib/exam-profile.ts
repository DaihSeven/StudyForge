import { err, ok, type Result } from '@studyforge/shared/domain';
import { InvalidExamError } from './invalid-exam.error';
import { createQuestionFormat, sameFormat, type QuestionFormat } from './question-format';

export interface ExamDomainProps {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly weightPercent: number;
}

export interface ExamProfileProps {
  readonly certification: { readonly provider: string; readonly name: string; readonly code: string };
  readonly guideVersion: string;
  /** Número de questões da prova REAL. */
  readonly totalQuestions: number;
  /** Tamanhos oferecidos no simulado geral. */
  readonly examSizes: readonly number[];
  readonly domains: readonly ExamDomainProps[];
  readonly questionTypes: readonly QuestionFormat[];
  /** Duração da prova real, em minutos. */
  readonly durationMinutes: number;
  readonly passingScorePercent: number;
  /** Pontuação oficial de aprovação, em texto livre transcrito do guia (ex.: "700 de 1.000"). Opcional; mostrada ao lado da nota de corte em percentual. */
  readonly officialPassingScore?: string;
}

const blank = (value: unknown): boolean => typeof value !== 'string' || value.trim() === '';

/**
 * Perfil da prova (REGRAS_DO_PRODUTO, seção 5). Só existe em estado válido. Todos os números vêm do guia
 * oficial: nada aqui é fixo, nem o formato das questões.
 */
export class ExamProfile {
  private constructor(readonly props: ExamProfileProps) {}

  static create(props: ExamProfileProps): Result<ExamProfile, InvalidExamError> {
    const failure = validate(props);
    return failure ? err(failure) : ok(new ExamProfile(deepFreeze(props)));
  }

  domain(id: string): ExamDomainProps | undefined {
    return this.props.domains.find((domain) => domain.id === id);
  }

  /** O simulado geral só oferece os tamanhos listados no perfil. */
  offersSize(size: number): boolean {
    return this.props.examSizes.includes(size);
  }

  hasFormat(format: QuestionFormat): boolean {
    return this.props.questionTypes.some((candidate) => sameFormat(candidate, format));
  }
}

function deepFreeze(props: ExamProfileProps): ExamProfileProps {
  return Object.freeze({
    ...props,
    certification: Object.freeze({ ...props.certification }),
    examSizes: Object.freeze([...props.examSizes]),
    domains: Object.freeze(props.domains.map((domain) => Object.freeze({ ...domain }))),
    questionTypes: Object.freeze(props.questionTypes.map((format) => Object.freeze({ ...format }))),
  });
}

function validate(props: ExamProfileProps): InvalidExamError | null {
  const { certification, guideVersion } = props;
  if (blank(certification?.provider) || blank(certification?.name) || blank(certification?.code) || blank(guideVersion)) {
    return new InvalidExamError('EMPTY_TEXT', 'Certification provider, name, code and guide version cannot be blank.');
  }
  if (props.officialPassingScore !== undefined && blank(props.officialPassingScore)) {
    return new InvalidExamError('EMPTY_TEXT', 'The official passing score, when given, cannot be blank.');
  }
  if (!Number.isInteger(props.totalQuestions) || props.totalQuestions < 1) {
    return new InvalidExamError('INVALID_TOTAL_QUESTIONS', 'Total of exam questions must be an integer >= 1.', { totalQuestions: props.totalQuestions });
  }
  const badSize = props.examSizes.find((size) => !Number.isInteger(size) || size < 1 || size > props.totalQuestions);
  if (props.examSizes.length === 0 || badSize !== undefined) {
    return new InvalidExamError('INVALID_EXAM_SIZE', 'Exam sizes must be a non-empty list of integers between 1 and the exam total.', { size: badSize ?? 0 });
  }
  if (!Number.isInteger(props.durationMinutes) || props.durationMinutes < 1) {
    return new InvalidExamError('INVALID_DURATION', 'Duration must be an integer number of minutes >= 1.', { durationMinutes: props.durationMinutes });
  }
  if (!Number.isInteger(props.passingScorePercent) || props.passingScorePercent < 1 || props.passingScorePercent > 100) {
    return new InvalidExamError('INVALID_PASSING_SCORE', 'Passing score must be an integer between 1 and 100.', { passingScorePercent: props.passingScorePercent });
  }
  return validateDomains(props) ?? validateFormats(props);
}

function validateDomains(props: ExamProfileProps): InvalidExamError | null {
  if (props.domains.length === 0) {
    return new InvalidExamError('NO_DOMAINS', 'A profile needs at least one domain.');
  }
  if (props.domains.some((domain) => blank(domain.id) || blank(domain.name) || blank(domain.description))) {
    return new InvalidExamError('EMPTY_TEXT', 'Domain id, name and description cannot be blank.');
  }
  const ids = new Set<string>();
  for (const domain of props.domains) {
    if (ids.has(domain.id)) {
      return new InvalidExamError('DUPLICATE_DOMAIN_ID', `Domain id "${domain.id}" is repeated.`, { domainId: domain.id });
    }
    ids.add(domain.id);
  }
  const badWeight = props.domains.find((domain) => !Number.isInteger(domain.weightPercent) || domain.weightPercent < 0 || domain.weightPercent > 100);
  if (badWeight) {
    return new InvalidExamError('INVALID_DOMAIN_WEIGHT', `Weight of domain "${badWeight.id}" must be an integer between 0 and 100.`, { domainId: badWeight.id });
  }
  const sum = props.domains.reduce((total, domain) => total + domain.weightPercent, 0);
  return sum === 100 ? null : new InvalidExamError('INVALID_WEIGHTS_SUM', `Domain weights must add up to exactly 100, got ${sum}.`, { sum });
}

function validateFormats(props: ExamProfileProps): InvalidExamError | null {
  if (props.questionTypes.length === 0) {
    return new InvalidExamError('NO_QUESTION_FORMATS', 'A profile needs at least one question format.');
  }
  const seen: QuestionFormat[] = [];
  for (const format of props.questionTypes) {
    const checked = createQuestionFormat(format);
    if (checked.isErr()) {
      return checked.error;
    }
    if (seen.some((candidate) => sameFormat(candidate, format))) {
      return new InvalidExamError('DUPLICATE_QUESTION_FORMAT', `Format ${format.alternatives}/${format.correct} is repeated.`, { ...format });
    }
    seen.push(format);
  }
  return null;
}
