import { Inject, Injectable } from '@nestjs/common';
import { drawExamQuestionIds, ExamAttempt, ExamQuestion, InsufficientQuestionsError, InvalidExamError, type DomainShortage, type GuideRouter, type RandomSource } from '@studyforge/quiz/domain';
import type { ExamAttemptView, StartGeneralExamRequest } from '@studyforge/shared/contracts';
import { EntityId, err, ok, type Result } from '@studyforge/shared/domain';
import { toView } from '../mappers/attempt.mapper';
import { ATTEMPT_ID_GENERATOR_TOKEN, type AttemptIdGenerator } from '../ports/attempt-id-generator.port';
import { CURRENT_STUDENT_TOKEN, type CurrentStudent } from '../ports/current-student.port';
import { EXAM_ATTEMPT_REPOSITORY_TOKEN, type ExamAttemptRepository } from '../ports/exam-attempt.repository';
import { EXAM_CLOCK_TOKEN, type ExamClock } from '../ports/exam-clock.port';
import { QUESTION_BANK_TOKEN, type QuestionBank } from '../ports/question-bank.port';
import { RANDOM_SOURCE_TOKEN } from '../ports/random-source.port';
import { SEEN_QUESTIONS_TOKEN, type SeenQuestions } from '../ports/seen-questions.port';
import { GUIDE_ROUTER_TOKEN } from './certification.use-cases';

/** Os domínios que faltam questões, se o erro for essa recusa; senão `null`. A api usa isto para montar a resposta 409 sem conhecer o domínio. */
export function shortagesOf(error: { readonly code: string }): readonly DomainShortage[] | null {
  return error instanceof InsufficientQuestionsError ? error.shortages : null;
}

/**
 * Simulado GERAL (REGRAS_DO_PRODUTO, seções 4 e 8): o aluno escolhe a certificação, o tamanho (dos tamanhos do perfil) e o modo.
 * O perfil vem do guia escolhido pelo roteador; as questões são sorteadas do banco geral por cotas, preferindo as que o aluno ainda não viu,
 * e a tentativa guarda o snapshot delas. Só usa questões da versão atual do guia. Devolve a visão SEM gabarito.
 */
@Injectable()
export class StartGeneralExamUseCase {
  constructor(
    @Inject(GUIDE_ROUTER_TOKEN) private readonly router: GuideRouter,
    @Inject(QUESTION_BANK_TOKEN) private readonly bank: QuestionBank,
    @Inject(SEEN_QUESTIONS_TOKEN) private readonly seen: SeenQuestions,
    @Inject(EXAM_ATTEMPT_REPOSITORY_TOKEN) private readonly repository: ExamAttemptRepository,
    @Inject(ATTEMPT_ID_GENERATOR_TOKEN) private readonly ids: AttemptIdGenerator,
    @Inject(EXAM_CLOCK_TOKEN) private readonly clock: ExamClock,
    @Inject(CURRENT_STUDENT_TOKEN) private readonly student: CurrentStudent,
    @Inject(RANDOM_SOURCE_TOKEN) private readonly random: RandomSource,
  ) {}

  async execute(command: StartGeneralExamRequest): Promise<Result<ExamAttemptView, InvalidExamError>> {
    const found = this.router.find(command.certificationCode);
    if (found.isErr()) {
      return err(found.error);
    }
    const profile = found.value;
    if (!profile.offersSize(command.size)) {
      return err(new InvalidExamError('SIZE_NOT_OFFERED', `Size ${command.size} is not offered by this exam (${profile.props.examSizes.join(', ')}).`, { size: command.size }));
    }

    const studentId = this.student.studentId();
    const { code } = profile.props.certification;
    const candidates = await this.bank.listApprovedCandidates(code, profile.props.guideVersion);
    const seenIds = await this.seen.idsSeenBy(studentId, code);
    const drawn = drawExamQuestionIds(profile, command.size, candidates, seenIds, this.random);
    if (drawn.isErr()) {
      return err(drawn.error);
    }

    const stored = new Map((await this.bank.findByIds(drawn.value)).map((question) => [question.props.id, question]));
    const questions: ExamQuestion[] = [];
    for (const id of drawn.value) {
      const bankQuestion = stored.get(id);
      if (!bankQuestion) {
        return err(new InvalidExamError('UNKNOWN_QUESTION', `Question "${id}" was drawn but is no longer in the bank.`, { questionId: id }));
      }
      const question = ExamQuestion.create(bankQuestion.props, profile);
      if (question.isErr()) {
        return err(question.error);
      }
      questions.push(question.value);
    }

    const now = this.clock.nowMs();
    const started = ExamAttempt.start({
      id: EntityId.create(this.ids.generate()),
      owner: { kind: 'GENERAL', studentId: EntityId.create(studentId) },
      profile,
      questions,
      mode: command.mode,
      now,
    });
    if (started.isErr()) {
      return err(started.error);
    }
    await this.repository.save(started.value);
    return ok(toView(started.value, now));
  }
}
