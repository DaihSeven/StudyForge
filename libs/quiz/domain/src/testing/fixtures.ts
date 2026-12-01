/** Dados FICTÍCIOS para os testes do quiz (certificação, domínios e pesos inventados). Não entra no build da lib. */
import type { ExamProfile, ExamProfileProps } from '../lib/exam-profile';
import { ExamQuestion, type ExamQuestionProps } from '../lib/exam-question';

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

const alts = (count: number, correct: string[]) => 'ABCDEFGH'.slice(0, count).split('').map((letter) => ({ letter, text: `Alternativa ${letter}`, isCorrect: correct.includes(letter) }));

/** As 25 questões do simulado fictício: cotas 10/7/5/3 (D1..D4), sendo 20 de 4/1 (A correta) e 5 de 5/2 (B e D corretas). */
export function fullExamQuestions(profile: ExamProfile): ExamQuestion[] {
  const counts: [string, number][] = [['D1', 10], ['D2', 7], ['D3', 5], ['D4', 3]];
  const questions: ExamQuestion[] = [];
  let multiple = 5;
  for (const [domainId, count] of counts) {
    for (let index = 0; index < count; index += 1) {
      const isMultiple = multiple > 0 && index % 2 === 1 && domainId !== 'D4' ? (multiple -= 1, true) : false;
      const props = isMultiple
        ? questionProps({ id: `${domainId}-${index}`, domainId, format: { alternatives: 5, correct: 2 }, alternatives: alts(5, ['B', 'D']) })
        : questionProps({ id: `${domainId}-${index}`, domainId, format: { alternatives: 4, correct: 1 }, alternatives: alts(4, ['A']) });
      questions.push(ExamQuestion.create(props, profile).getOrThrow());
    }
  }
  return questions;
}

/** Fonte de aleatoriedade FICTÍCIA e determinística (LCG) para os testes do sorteio: mesma semente, mesmo resultado. */
export function seededRandom(seed: number): { next(): number } {
  let state = seed >>> 0;
  return {
    next: () => {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return state / 4294967296;
    },
  };
}
