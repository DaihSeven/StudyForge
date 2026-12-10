import { ExamAttempt, ExamProfile, ExamQuestion, type AttemptOwner, type AttemptState, type ExamAnswers, type ExamProfileProps, type ExamQuestionProps } from '@studyforge/quiz/domain';
import { EntityId, OrganizationId } from '@studyforge/shared/domain';

/**
 * Linha de `exam_attempts` como o repositório a vê. É a forma ESTRUTURAL da tabela: nenhum tipo gerado pelo Prisma sai desta pasta.
 * Os snapshots são JSON do perfil e das questões como estavam na tentativa (REGRAS_DO_PRODUTO, seção 8).
 */
export interface ExamAttemptRecord {
  readonly id: string;
  readonly ownerKind: 'GENERAL' | 'MENTOR';
  readonly studentId: string;
  readonly organizationId: string | null;
  readonly certificationCode: string;
  readonly guideVersion: string;
  readonly mode: 'STUDY' | 'EXAM';
  readonly durationMinutes: number;
  readonly startedAt: Date;
  readonly deadlineAt: Date | null;
  readonly finishedAt: Date | null;
  readonly finishedBy: 'USER' | 'TIMEOUT' | null;
  readonly answers: unknown;
  readonly confirmed: unknown;
  readonly profileSnapshot: unknown;
  readonly questionsSnapshot: unknown;
}

/** Os dados que o repositório grava: a linha com os campos Json já em forma de dado puro. */
export type ExamAttemptRecordData = Omit<ExamAttemptRecord, 'answers' | 'confirmed' | 'profileSnapshot' | 'questionsSnapshot'> & {
  readonly answers: Record<string, string[]>;
  readonly confirmed: string[];
  readonly profileSnapshot: ExamProfileProps;
  readonly questionsSnapshot: ExamQuestionProps[];
};

/** A linha gravada não vira uma tentativa válida (dado corrompido ou editado por fora). Nunca deveria acontecer. */
export class StoredAttemptInvalidError extends Error {
  constructor(attemptId: string, reason: string) {
    super(`Stored exam attempt "${attemptId}" is not valid: ${reason}`);
    this.name = 'StoredAttemptInvalidError';
  }
}

const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

export function toRecord(attempt: ExamAttempt): ExamAttemptRecordData {
  const { state } = attempt;
  const organizationId = state.owner.kind === 'MENTOR' ? state.owner.organizationId.value : null;
  return {
    id: state.id.value,
    ownerKind: state.owner.kind,
    studentId: state.owner.studentId.value,
    organizationId,
    certificationCode: state.profile.props.certification.code,
    guideVersion: state.guideVersion,
    mode: state.mode,
    durationMinutes: state.durationMinutes,
    startedAt: new Date(state.startedAt),
    deadlineAt: state.deadlineAt === null ? null : new Date(state.deadlineAt),
    finishedAt: state.finishedAt === null ? null : new Date(state.finishedAt),
    finishedBy: state.finishedBy,
    answers: copy(state.answers) as Record<string, string[]>,
    confirmed: [...state.confirmed],
    profileSnapshot: copy(state.profile.props),
    questionsSnapshot: state.questions.map((question) => copy(question.props)),
  };
}

/** Reidrata a tentativa revalidando tudo pelo domínio (perfil, questões e `ExamAttempt.restore`). */
export function fromRecord(row: ExamAttemptRecord): ExamAttempt {
  try {
    const profile = ExamProfile.create(row.profileSnapshot as ExamProfileProps).getOrThrow();
    const questionProps = row.questionsSnapshot;
    if (!Array.isArray(questionProps)) {
      throw new Error('the question snapshot is not a list');
    }
    const questions = questionProps.map((props) => ExamQuestion.create(props as ExamQuestionProps, profile).getOrThrow());
    const studentId = EntityId.create(row.studentId);
    const owner: AttemptOwner = row.ownerKind === 'MENTOR' ? ({ kind: 'MENTOR', studentId, organizationId: row.organizationId === null ? undefined : OrganizationId.create(row.organizationId) } as AttemptOwner) : row.organizationId === null ? { kind: 'GENERAL', studentId } : ({ kind: 'GENERAL', studentId, organizationId: OrganizationId.create(row.organizationId) } as unknown as AttemptOwner);
    const state: AttemptState = {
      id: EntityId.create(row.id),
      owner,
      mode: row.mode,
      profile,
      questions,
      guideVersion: row.guideVersion,
      durationMinutes: row.durationMinutes,
      startedAt: row.startedAt.getTime(),
      deadlineAt: row.deadlineAt === null ? null : row.deadlineAt.getTime(),
      answers: row.answers as ExamAnswers,
      confirmed: row.confirmed as readonly string[],
      finishedAt: row.finishedAt === null ? null : row.finishedAt.getTime(),
      finishedBy: row.finishedBy,
    };
    return ExamAttempt.restore(state).getOrThrow();
  } catch (error) {
    throw new StoredAttemptInvalidError(row.id, error instanceof Error ? error.message : String(error));
  }
}
