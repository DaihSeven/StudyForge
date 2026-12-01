/** Fakes e dados FICTÍCIOS para os testes da aplicação (sem banco, sem Nest). Não entra no build da lib. */
import { ExamProfile, ExamQuestion, type ExamAttempt, type ExamProfileProps } from '@studyforge/quiz/domain';
import type { EntityId } from '@studyforge/shared/domain';
import type { AttemptIdGenerator } from '../lib/ports/attempt-id-generator.port';
import type { CurrentStudent } from '../lib/ports/current-student.port';
import type { ExamAttemptRepository } from '../lib/ports/exam-attempt.repository';
import type { ExamClock } from '../lib/ports/exam-clock.port';
import type { ExamSource } from '../lib/ports/exam-source.port';

export const T0 = 1_000_000;
export const MIN = 60_000;

/** Perfil mínimo: prova de 4 questões, 2 domínios de 50%, formatos 3/1 e 4/2, 10 minutos, corte de 50%. */
export function makeProfile(): ExamProfile {
  return ExamProfile.create({
    certification: { provider: 'Exemplo', name: 'Fictícia', code: 'FIC-01' },
    guideVersion: 'ficticia-1',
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

/** q1 (D1, 3/1, A), q2 (D1, 4/2, B e D), q3 (D2, 3/1, C), q4 (D2, 4/2, A e B). Explicações únicas, para provar que não vazam. */
export function makeQuestions(profile: ExamProfile): ExamQuestion[] {
  const specs: [string, string, number, string[]][] = [
    ['q1', 'D1', 3, ['A']],
    ['q2', 'D1', 4, ['B', 'D']],
    ['q3', 'D2', 3, ['C']],
    ['q4', 'D2', 4, ['A', 'B']],
  ];
  return specs.map(([id, domainId, count, correct]) =>
    ExamQuestion.create(
      {
        id,
        certificationCode: 'FIC-01',
        domainId,
        format: { alternatives: count, correct: correct.length },
        statement: `Enunciado de ${id}?`,
        alternatives: letters(count, correct),
        explanation: `EXPLICACAO-SECRETA-${id}`,
      },
      profile,
    ).getOrThrow(),
  );
}

export class FakeClock implements ExamClock {
  constructor(public now = T0) {}
  nowMs(): number {
    return this.now;
  }
}

export class FakeStudent implements CurrentStudent {
  constructor(public id = 'student-1') {}
  studentId(): string {
    return this.id;
  }
}

export class FakeIds implements AttemptIdGenerator {
  private n = 0;
  generate(): string {
    this.n += 1;
    return `attempt-${this.n}`;
  }
}

export class FakeSource implements ExamSource {
  readonly profile = makeProfile();
  readonly questions = makeQuestions(this.profile);
  async loadGeneralExam() {
    return { profile: this.profile, questions: this.questions };
  }
}

export class InMemoryAttempts implements ExamAttemptRepository {
  readonly items = new Map<string, ExamAttempt>();
  saves = 0;
  async save(attempt: ExamAttempt): Promise<void> {
    this.saves += 1;
    this.items.set(attempt.id.value, attempt);
  }
  async findById(id: EntityId): Promise<ExamAttempt | null> {
    return this.items.get(id.value) ?? null;
  }
}

/** Propriedades de perfil FICTÍCIAS para os testes dos guias (certificação "Exemplo"). */
export function guideProps(code: string, provider = 'Exemplo', overrides: Partial<ExamProfileProps> = {}): ExamProfileProps {
  return {
    certification: { provider, name: `Certificação ${code}`, code },
    guideVersion: 'ficticia-1',
    totalQuestions: 65,
    examSizes: [25, 65],
    domains: [
      { id: 'D1', name: 'Domínio 1', description: 'Descrição 1', weightPercent: 60 },
      { id: 'D2', name: 'Domínio 2', description: 'Descrição 2', weightPercent: 40 },
    ],
    questionTypes: [
      { alternatives: 4, correct: 1 },
      { alternatives: 5, correct: 2 },
    ],
    durationMinutes: 90,
    passingScorePercent: 70,
    officialPassingScore: '700 de 1.000',
    ...overrides,
  };
}

/** O nome de arquivo que o roteador espera para um guia fictício. */
export const guideFile = (code: string, provider = 'Exemplo') => `${provider.toLowerCase()}-${code.toLowerCase()}.md`;
