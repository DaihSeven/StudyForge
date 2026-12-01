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
