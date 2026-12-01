/** Dados FICTÍCIOS para os testes da infra do quiz (certificação "Exemplo", FIC-01). Não entra no build da lib. */
import { ExamProfile, ExamQuestion, type ExamQuestionProps } from '@studyforge/quiz/domain';
import type { BankQuestion } from '@studyforge/quiz/application';

/** Prova de 4 questões, dois domínios de 50% (cota 2 e 2), formatos 3/1 e 4/2. */
export function fictitiousProfile(overrides: { guideVersion?: string } = {}): ExamProfile {
  return ExamProfile.create({
    certification: { provider: 'Exemplo', name: 'Certificação Fictícia', code: 'FIC-01' },
    guideVersion: overrides.guideVersion ?? 'ficticia-1',
    totalQuestions: 4,
    examSizes: [4],
    domains: [
      { id: 'D1', name: 'Domínio 1', description: 'd1', weightPercent: 50 },
      { id: 'D2', name: 'Domínio 2', description: 'd2', weightPercent: 50 },
    ],
    questionTypes: [
      { alternatives: 3, correct: 1 },
      { alternatives: 4, correct: 2 },
    ],
    durationMinutes: 10,
    passingScorePercent: 50,
  }).getOrThrow();
}

const letters = (count: number, correct: string[]) => 'ABCD'.slice(0, count).split('').map((letter) => ({ letter, text: `Texto ${letter}`, isCorrect: correct.includes(letter) }));

export function questionProps(id: string, domainId = 'D1', overrides: Partial<ExamQuestionProps> = {}): ExamQuestionProps {
  return { id, certificationCode: 'FIC-01', domainId, format: { alternatives: 3, correct: 1 }, statement: `Enunciado de ${id}?`, alternatives: letters(3, ['A']), explanation: `Explicação de ${id}.`, ...overrides };
}

export const bankQuestion = (id: string, domainId = 'D1', guideVersion = 'ficticia-1', overrides: Partial<ExamQuestionProps> = {}): BankQuestion => ({ guideVersion, props: questionProps(id, domainId, overrides) });

/** 2 questões por domínio: a-D1, b-D1, c-D2, d-D2. */
export function fictitiousExam() {
  const profile = fictitiousProfile();
  const questions = ['a-D1', 'b-D1', 'c-D2', 'd-D2'].map((id) => ExamQuestion.create(questionProps(id, id.split('-')[1]), profile).getOrThrow());
  return { profile, questions };
}
