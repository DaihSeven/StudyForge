import { Injectable } from '@nestjs/common';
import type { ExamSource, ExamSourceData } from '@studyforge/quiz/application';
import { ExamProfile, ExamQuestion } from '@studyforge/quiz/domain';
import { ExamProfileSchema, ExamQuestionSchema } from '@studyforge/shared/contracts';
import { FICTITIOUS_EXAM } from './fictitious-exam.data';

/**
 * Fonte FICTÍCIA do simulado geral. Valida o formato com os contratos e as regras com o domínio ao carregar; se algo
 * estiver errado, falha ALTO (erro claro), nunca serve um exame inconsistente. Sai na Fatia 4 (banco geral).
 */
@Injectable()
export class FictitiousExamSource implements ExamSource {
  private loaded: ExamSourceData | null = null;

  constructor(private readonly raw: unknown = FICTITIOUS_EXAM) {}

  async loadGeneralExam(): Promise<ExamSourceData> {
    this.loaded ??= this.build();
    return this.loaded;
  }

  private build(): ExamSourceData {
    const { profile: rawProfile, questions: rawQuestions } = this.raw as { profile: unknown; questions: unknown[] };
    const parsedProfile = ExamProfileSchema.parse(rawProfile);
    const profile = ExamProfile.create({ ...parsedProfile, questionTypes: parsedProfile.questionTypes }).getOrThrow();
    const questions = rawQuestions.map((rawQuestion) => {
      const { type, ...question } = ExamQuestionSchema.parse(rawQuestion);
      return ExamQuestion.create({ ...question, format: type }, profile).getOrThrow();
    });
    return { profile, questions };
  }
}
