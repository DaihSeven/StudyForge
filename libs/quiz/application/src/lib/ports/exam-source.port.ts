import type { ExamProfile, ExamQuestion } from '@studyforge/quiz/domain';

export interface ExamSourceData {
  readonly profile: ExamProfile;
  readonly questions: readonly ExamQuestion[];
}

/**
 * De onde vem o simulado geral. O núcleo do quiz não sabe a origem das questões (CLAUDE.md, seção 1):
 * hoje é um exame FICTÍCIO em memória; na Fatia 4 será o banco geral, sorteado pelas cotas do perfil.
 */
export interface ExamSource {
  loadGeneralExam(): Promise<ExamSourceData>;
}

export const EXAM_SOURCE_TOKEN = Symbol('ExamSource');
