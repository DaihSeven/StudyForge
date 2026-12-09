import { EntityId, err, ok, OrganizationId, type Result } from '@studyforge/shared/domain';
import { checkExamComposition } from './exam-composition';
import { examDurationMinutes } from './exam-duration';
import type { ExamProfile } from './exam-profile';
import type { ExamQuestion } from './exam-question';
import { isAnswerCorrect, scoreAttempt, type ExamAnswers, type ExamScore } from './exam-scoring';
import { InvalidExamError } from './invalid-exam.error';

export type ExamMode = 'STUDY' | 'EXAM';
export type FinishedBy = 'USER' | 'TIMEOUT';

/**
 * Dono da tentativa (CLAUDE.md, regra 6): são DOIS tipos explícitos, nunca um `organizationId` opcional.
 * Simulado do mentor: `organizationId` obrigatório. Simulado geral: pertence ao aluno, sem organização.
 */
export type AttemptOwner =
  | { readonly kind: 'GENERAL'; readonly studentId: EntityId }
  | { readonly kind: 'MENTOR'; readonly studentId: EntityId; readonly organizationId: OrganizationId };

export interface StartExamAttemptProps {
  readonly id: EntityId;
  readonly owner: AttemptOwner;
  readonly profile: ExamProfile;
  readonly questions: readonly ExamQuestion[];
  readonly mode: ExamMode;
  /** Instante de início, em milissegundos (vem de um `Clock` fora do domínio). */
  readonly now: number;
}

export interface AttemptState {
  readonly id: EntityId;
  readonly owner: AttemptOwner;
  readonly mode: ExamMode;
  readonly profile: ExamProfile;
  /** Snapshot das questões da tentativa: edições futuras do banco não a alteram. */
  readonly questions: readonly ExamQuestion[];
  /** Versão do guia do perfil em que a tentativa foi feita. */
  readonly guideVersion: string;
  readonly durationMinutes: number;
  readonly startedAt: number;
  /** Só na prova. */
  readonly deadlineAt: number | null;
  readonly answers: ExamAnswers;
  /** Estudo: ids das questões com feedback dado e resposta travada, na ordem em que foram respondidas. */
  readonly confirmed: readonly string[];
  readonly finishedAt: number | null;
  readonly finishedBy: FinishedBy | null;
}

export interface QuestionFeedback {
  readonly questionId: string;
  readonly isCorrect: boolean;
  readonly correctLetters: readonly string[];
  readonly explanation: string;
}

export interface ReviewItem extends QuestionFeedback {
  readonly selectedLetters: readonly string[];
}

/**
 * Resultado de uma tentativa finalizada (REGRAS_DO_PRODUTO, seções 9 e 10). No estudo: acertos e percentual, total e por domínio
 * (`passed`, `passingScorePercent`, a pontuação oficial, o provedor e `review` são nulos: o feedback já veio a cada resposta). Na prova: também aprovado ou não, a nota de corte
 * do perfil e todas as explicações.
 */
export interface AttemptOutcome {
  readonly mode: ExamMode;
  readonly score: ExamScore;
  readonly passed: boolean | null;
  /** Nota de corte do perfil, em percentual. Só na prova, junto com o veredito. */
  readonly passingScorePercent: number | null;
  /** Pontuação oficial do guia (texto livre) e o nome do provedor, para mostrar ao lado da nota de corte. Só na prova. */
  readonly officialPassingScore: string | null;
  readonly certificationProvider: string | null;
  readonly review: readonly ReviewItem[] | null;
  readonly finishedBy: FinishedBy;
}

const MS_PER_MINUTE = 60_000;
const fail = (code: ConstructorParameters<typeof InvalidExamError>[0], message: string, details: Record<string, string | number> = {}) => err<never, InvalidExamError>(new InvalidExamError(code, message, details));

/**
 * Tentativa de simulado: o agregado que guarda a sessão (modos estudo e prova, REGRAS_DO_PRODUTO, seção 9).
 * Imutável: cada operação devolve uma nova tentativa ou um erro, e uma tentativa finalizada não muda mais (seção 10).
 * O tempo entra por parâmetro (`now`), vindo de um Clock fora do domínio.
 */
export class ExamAttempt {
  private constructor(readonly state: AttemptState) {}

  static start(props: StartExamAttemptProps): Result<ExamAttempt, InvalidExamError> {
    const ownerFailure = validateOwner(props.owner);
    if (ownerFailure) {
      return err(ownerFailure);
    }
    if (props.mode !== 'STUDY' && props.mode !== 'EXAM') {
      return fail('INVALID_MODE', `Mode must be STUDY or EXAM, got "${String(props.mode)}".`);
    }
    if (!Number.isFinite(props.now)) {
      return fail('INVALID_TIME', 'Start time must be a finite number of milliseconds.');
    }
    const composition = checkExamComposition(props.profile, props.questions, props.owner.kind);
    if (composition.isErr()) {
      return err(composition.error);
    }
    const duration = examDurationMinutes(props.profile.props.durationMinutes, props.questions.length, props.profile.props.totalQuestions);
    if (duration.isErr()) {
      return err(duration.error);
    }
    return ok(
      new ExamAttempt(
        Object.freeze({
          id: props.id,
          owner: props.owner,
          mode: props.mode,
          profile: props.profile,
          questions: Object.freeze([...props.questions]),
          guideVersion: props.profile.props.guideVersion,
          durationMinutes: duration.value,
          startedAt: props.now,
          deadlineAt: props.mode === 'EXAM' ? props.now + duration.value * MS_PER_MINUTE : null,
          answers: Object.freeze({}),
          confirmed: Object.freeze([]),
          finishedAt: null,
          finishedBy: null,
        }),
      ),
    );
  }

  /**
   * Reidrata uma tentativa que já foi gravada (início, respostas, finalizada ou não). Não recalcula nada que `start` decide
   * (prazo, duração, hora): usa o estado dado, mas recusa o que o agregado nunca produziria. Não muda nenhuma outra operação:
   * depois de restaurada, a tentativa se comporta igual à original (inclusive finalizada, que continua sem poder mudar).
   */
  static restore(state: AttemptState): Result<ExamAttempt, InvalidExamError> {
    const failure = validateRestorable(state);
    if (failure) {
      return err(failure);
    }
    return ok(
      new ExamAttempt(
        Object.freeze({
          ...state,
          questions: Object.freeze([...state.questions]),
          answers: Object.freeze(Object.fromEntries(Object.entries(state.answers).map(([questionId, letters]) => [questionId, Object.freeze([...letters])]))),
          confirmed: Object.freeze([...state.confirmed]),
        }),
      ),
    );
  }

  get id(): EntityId {
    return this.state.id;
  }

  get isFinished(): boolean {
    return this.state.finishedBy !== null;
  }

  /** Estudo: índice da questão atual (a primeira ainda sem feedback). Prova: sempre 0, a navegação é livre. */
  get currentQuestionIndex(): number {
    return this.state.mode === 'STUDY' ? Math.min(this.state.confirmed.length, this.state.questions.length - 1) : 0;
  }

  /** Se o prazo da prova esgotou, devolve a tentativa finalizada por TIMEOUT; senão devolve a própria tentativa. */
  settle(now: number): ExamAttempt {
    if (this.isFinished || this.state.deadlineAt === null || now < this.state.deadlineAt) {
      return this;
    }
    return this.with({ finishedAt: this.state.deadlineAt, finishedBy: 'TIMEOUT' });
  }

  select(questionId: string, letter: string, now: number): Result<ExamAttempt, InvalidExamError> {
    const open = this.ensureOpen(now);
    if (open) {
      return err(open);
    }
    const question = this.state.questions.find((candidate) => candidate.props.id === questionId);
    if (!question) {
      return fail('UNKNOWN_QUESTION', `Question "${questionId}" is not part of this attempt.`, { questionId });
    }
    if (!question.props.alternatives.some((alternative) => alternative.letter === letter)) {
      return fail('UNKNOWN_LETTER', `Letter "${letter}" does not exist in question "${questionId}".`, { questionId });
    }
    const studyFailure = this.ensureStudyTurn(questionId);
    if (studyFailure) {
      return err(studyFailure);
    }

    const marked = this.state.answers[questionId] ?? [];
    const limit = question.props.format.correct;
    let next: readonly string[];
    if (limit === 1) {
      next = [letter];
    } else if (marked.includes(letter)) {
      next = marked.filter((candidate) => candidate !== letter);
    } else if (marked.length >= limit) {
      return ok(this);
    } else {
      next = [...marked, letter];
    }
    return ok(this.with({ answers: Object.freeze({ ...this.state.answers, [questionId]: Object.freeze(next) }) }));
  }

  /** Só no estudo: confirma a resposta da questão atual (com o número exato de letras) e trava a resposta. */
  confirm(questionId: string, now: number): Result<ExamAttempt, InvalidExamError> {
    const open = this.ensureOpen(now);
    if (open) {
      return err(open);
    }
    if (this.state.mode !== 'STUDY') {
      return fail('NOT_STUDY_MODE', 'Only the study mode confirms an answer with immediate feedback.');
    }
    const question = this.state.questions.find((candidate) => candidate.props.id === questionId);
    if (!question) {
      return fail('UNKNOWN_QUESTION', `Question "${questionId}" is not part of this attempt.`, { questionId });
    }
    const studyFailure = this.ensureStudyTurn(questionId);
    if (studyFailure) {
      return err(studyFailure);
    }
    if ((this.state.answers[questionId]?.length ?? 0) !== question.props.format.correct) {
      return fail('WRONG_ANSWER_COUNT', `Mark exactly ${question.props.format.correct} alternative(s) before confirming.`, { questionId });
    }
    return ok(this.with({ confirmed: Object.freeze([...this.state.confirmed, questionId]) }));
  }

  /** Prova: finaliza (por TIMEOUT se o prazo já passou). Estudo: só depois de confirmar todas as questões. */
  finish(now: number): Result<ExamAttempt, InvalidExamError> {
    if (this.isFinished) {
      return fail('ATTEMPT_FINISHED', 'This attempt is already finished and cannot change.');
    }
    const settled = this.settle(now);
    if (settled !== this) {
      return ok(settled);
    }
    if (this.state.mode === 'STUDY' && this.state.confirmed.length < this.state.questions.length) {
      return fail('STUDY_INCOMPLETE', 'In study mode, answer every question before finishing.');
    }
    return ok(this.with({ finishedAt: now, finishedBy: 'USER' }));
  }

  /** Estudo: feedback de uma questão já confirmada (alternativa correta e explicação). Na prova só existe via `outcome()`. */
  feedbackFor(questionId: string): Result<QuestionFeedback, InvalidExamError> {
    const question = this.state.questions.find((candidate) => candidate.props.id === questionId);
    if (!question) {
      return fail('UNKNOWN_QUESTION', `Question "${questionId}" is not part of this attempt.`, { questionId });
    }
    if (this.state.mode !== 'STUDY' || !this.state.confirmed.includes(questionId)) {
      return fail('FEEDBACK_NOT_AVAILABLE', 'Feedback is only given right after answering, in study mode.', { questionId });
    }
    return ok(feedbackOf(question, this.state.answers[questionId] ?? []));
  }

  outcome(): Result<AttemptOutcome, InvalidExamError> {
    if (this.state.finishedBy === null) {
      return fail('ATTEMPT_NOT_FINISHED', 'The result only exists after the attempt is finished.');
    }
    const score = scoreAttempt(this.state.profile, this.state.questions, this.state.answers);
    const isExam = this.state.mode === 'EXAM';
    return ok({
      mode: this.state.mode,
      score,
      passed: isExam ? score.passed : null,
      passingScorePercent: isExam ? this.state.profile.props.passingScorePercent : null,
      officialPassingScore: isExam ? (this.state.profile.props.officialPassingScore ?? null) : null,
      certificationProvider: isExam ? this.state.profile.props.certification.provider : null,
      review: isExam ? this.state.questions.map((question) => ({ ...feedbackOf(question, this.state.answers[question.props.id] ?? []), selectedLetters: this.state.answers[question.props.id] ?? [] })) : null,
      finishedBy: this.state.finishedBy,
    });
  }

  private with(changes: Partial<AttemptState>): ExamAttempt {
    return new ExamAttempt(Object.freeze({ ...this.state, ...changes }));
  }

  private ensureOpen(now: number): InvalidExamError | null {
    if (this.isFinished) {
      return new InvalidExamError('ATTEMPT_FINISHED', 'This attempt is already finished and cannot change.');
    }
    if (this.state.deadlineAt !== null && now >= this.state.deadlineAt) {
      return new InvalidExamError('DEADLINE_PASSED', 'The exam time is over: settle the attempt before changing it.');
    }
    return null;
  }

  /** Estudo: só a questão atual aceita resposta; as já confirmadas estão travadas. */
  private ensureStudyTurn(questionId: string): InvalidExamError | null {
    if (this.state.mode !== 'STUDY') {
      return null;
    }
    if (this.state.confirmed.includes(questionId)) {
      return new InvalidExamError('QUESTION_LOCKED', 'This answer is locked after the feedback.', { questionId });
    }
    if (this.state.questions[this.state.confirmed.length]?.props.id !== questionId) {
      return new InvalidExamError('NOT_CURRENT_QUESTION', 'In study mode, answer the questions in order.', { questionId });
    }
    return null;
  }
}

function feedbackOf(question: ExamQuestion, selected: readonly string[]): QuestionFeedback {
  return {
    questionId: question.props.id,
    isCorrect: isAnswerCorrect(question, selected),
    correctLetters: question.props.alternatives.filter((alternative) => alternative.isCorrect).map((alternative) => alternative.letter),
    explanation: question.props.explanation,
  };
}

function validateOwner(owner: AttemptOwner): InvalidExamError | null {
  if (!(owner?.studentId instanceof EntityId)) {
    return new InvalidExamError('STUDENT_REQUIRED', 'An attempt needs the student who takes it.');
  }
  const organizationId = (owner as { organizationId?: unknown }).organizationId;
  if (owner.kind === 'MENTOR') {
    return organizationId instanceof OrganizationId ? null : new InvalidExamError('ORGANIZATION_REQUIRED', 'A mentor exam attempt needs an organizationId.');
  }
  if (owner.kind === 'GENERAL') {
    return organizationId === undefined ? null : new InvalidExamError('GENERAL_ATTEMPT_WITH_ORGANIZATION', 'A general exam attempt belongs to the student and has no organization.');
  }
  return new InvalidExamError('INVALID_MODE', 'Unknown attempt owner kind.');
}

const invalidState = (message: string, details: Record<string, string | number> = {}) => new InvalidExamError('INVALID_ATTEMPT_STATE', message, details);

/** Confere um estado gravado contra as invariantes do agregado (as mesmas que `start`, `select`, `confirm` e `finish` garantem). */
function validateRestorable(state: AttemptState): InvalidExamError | null {
  const ownerFailure = validateOwner(state.owner);
  if (ownerFailure) {
    return ownerFailure;
  }
  if (state.mode !== 'STUDY' && state.mode !== 'EXAM') {
    return new InvalidExamError('INVALID_MODE', `Mode must be STUDY or EXAM, got "${String(state.mode)}".`);
  }
  if (!Number.isFinite(state.startedAt) || (state.deadlineAt !== null && !Number.isFinite(state.deadlineAt)) || (state.finishedAt !== null && !Number.isFinite(state.finishedAt))) {
    return new InvalidExamError('INVALID_TIME', 'Stored times must be finite numbers of milliseconds.');
  }
  const composition = checkExamComposition(state.profile, state.questions, state.owner.kind);
  if (composition.isErr()) {
    return composition.error;
  }
  if (state.guideVersion !== state.profile.props.guideVersion) {
    return invalidState('The attempt guide version must be the one of its profile snapshot.');
  }
  const duration = examDurationMinutes(state.profile.props.durationMinutes, state.questions.length, state.profile.props.totalQuestions);
  if (duration.isErr() || duration.value !== state.durationMinutes) {
    return invalidState('The attempt duration does not match its profile snapshot.');
  }
  if ((state.mode === 'EXAM') !== (state.deadlineAt !== null)) {
    return invalidState('Only the exam mode has a deadline.');
  }
  const finished = state.finishedAt !== null || state.finishedBy !== null;
  if (finished && (state.finishedAt === null || (state.finishedBy !== 'USER' && state.finishedBy !== 'TIMEOUT'))) {
    return invalidState('A finished attempt needs both the finish time and who finished it (USER or TIMEOUT).');
  }
  return validateRestorableAnswers(state, finished);
}

function validateRestorableAnswers(state: AttemptState, finished: boolean): InvalidExamError | null {
  const byId = new Map(state.questions.map((question) => [question.props.id, question]));
  for (const [questionId, letters] of Object.entries(state.answers)) {
    const question = byId.get(questionId);
    if (!question) {
      return new InvalidExamError('UNKNOWN_QUESTION', `Question "${questionId}" is not part of this attempt.`, { questionId });
    }
    if (letters.some((letter) => !question.props.alternatives.some((alternative) => alternative.letter === letter))) {
      return new InvalidExamError('UNKNOWN_LETTER', `An answer of question "${questionId}" uses a letter that does not exist.`, { questionId });
    }
    if (new Set(letters).size !== letters.length || letters.length > question.props.format.correct) {
      return invalidState(`The answer of question "${questionId}" repeats a letter or has more letters than correct answers.`, { questionId });
    }
  }
  if (state.mode === 'EXAM') {
    return state.confirmed.length === 0 ? null : invalidState('Only the study mode confirms answers.');
  }
  const inOrder = state.confirmed.length <= state.questions.length && state.confirmed.every((questionId, index) => state.questions[index].props.id === questionId);
  if (!inOrder) {
    return invalidState('Confirmed questions must be the first questions of the attempt, in order, with no repetition.');
  }
  const incomplete = state.confirmed.find((questionId) => (state.answers[questionId]?.length ?? 0) !== byId.get(questionId)?.props.format.correct);
  if (incomplete !== undefined) {
    return invalidState(`Question "${incomplete}" was confirmed without its full answer.`, { questionId: incomplete });
  }
  if (finished && state.confirmed.length < state.questions.length) {
    return invalidState('A finished study attempt must have every question confirmed.');
  }
  return null;
}
