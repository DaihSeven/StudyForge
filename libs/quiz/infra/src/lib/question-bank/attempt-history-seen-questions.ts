import { Inject, Injectable } from '@nestjs/common';
import { EXAM_ATTEMPT_REPOSITORY_TOKEN, type ExamAttemptRepository, type SeenQuestions } from '@studyforge/quiz/application';
import { normalizeCertificationCode } from '@studyforge/quiz/domain';

/**
 * "Viu" = a questão está no snapshot de alguma tentativa iniciada do aluno, na certificação pedida (finalizada ou não: iniciar já a expôs).
 * Lê as tentativas pelo repositório; enquanto elas são em memória, reiniciar a API zera o "visto". Quando forem persistidas, esta classe não muda.
 */
@Injectable()
export class AttemptHistorySeenQuestions implements SeenQuestions {
  constructor(@Inject(EXAM_ATTEMPT_REPOSITORY_TOKEN) private readonly attempts: ExamAttemptRepository) {}

  async idsSeenBy(studentId: string, certificationCode: string): Promise<ReadonlySet<string>> {
    const wanted = normalizeCertificationCode(certificationCode);
    const seen = new Set<string>();
    for (const attempt of await this.attempts.listByStudent(studentId)) {
      if (normalizeCertificationCode(attempt.state.profile.props.certification.code) === wanted) {
        attempt.state.questions.forEach((question) => seen.add(question.props.id));
      }
    }
    return seen;
  }
}
