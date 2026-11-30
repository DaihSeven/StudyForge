/** Dados FICTÍCIOS para os testes do quiz (certificação, domínios e pesos inventados). Não entra no build da lib. */
import type { ExamProfileProps } from '../lib/exam-profile';
import type { ExamQuestionProps } from '../lib/exam-question';

export function profileProps(overrides: Partial<ExamProfileProps> = {}): ExamProfileProps {
  return {
    certification: { provider: 'Exemplo', name: 'Certificação Fictícia', code: 'FIC-01' },
    guideVersion: 'ficticia-1',
    totalQuestions: 25,
    examSizes: [25],
    domains: [
      { id: 'D1', name: 'Domínio 1', description: 'Descrição 1', weightPercent: 40 },
      { id: 'D2', name: 'Domínio 2', description: 'Descrição 2', weightPercent: 28 },
      { id: 'D3', name: 'Domínio 3', description: 'Descrição 3', weightPercent: 20 },
      { id: 'D4', name: 'Domínio 4', description: 'Descrição 4', weightPercent: 12 },
    ],
    questionTypes: [
      { alternatives: 4, correct: 1 },
      { alternatives: 5, correct: 2 },
    ],
    durationMinutes: 30,
    passingScorePercent: 70,
    ...overrides,
  };
}

export function questionProps(overrides: Partial<ExamQuestionProps> = {}): ExamQuestionProps {
  return {
    id: 'q1',
    certificationCode: 'FIC-01',
    domainId: 'D1',
    format: { alternatives: 4, correct: 1 },
    statement: 'Enunciado fictício?',
    alternatives: [
      { letter: 'A', text: 'Alternativa A', isCorrect: true },
      { letter: 'B', text: 'Alternativa B', isCorrect: false },
      { letter: 'C', text: 'Alternativa C', isCorrect: false },
      { letter: 'D', text: 'Alternativa D', isCorrect: false },
    ],
    explanation: 'Porque A é a correta.',
    ...overrides,
  };
}
