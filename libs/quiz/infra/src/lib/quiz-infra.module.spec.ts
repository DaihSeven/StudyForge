import { Test } from '@nestjs/testing';
import { ConfirmAnswerUseCase, EXAM_ATTEMPT_REPOSITORY_TOKEN, FinishExamAttemptUseCase, GetExamAttemptUseCase, QUESTION_BANK_TOKEN, SelectAnswerUseCase, StartGeneralExamUseCase } from '@studyforge/quiz/application';
import { PrismaService } from '@studyforge/shared/prisma';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { bankQuestion } from '../testing/exam-fixtures';
import { InMemoryExamAttemptRepository } from './exam-attempt/in-memory-exam-attempt.repository';
import { PrismaExamAttemptRepository } from './exam-attempt/prisma-exam-attempt.repository';
import { GUIDES_DIR_TOKEN } from './guide/certification-infra.module';
import { InMemoryQuestionBank } from './question-bank/in-memory-question-bank';
import { DEMO_STUDENT_ENV_TOKEN } from './runtime/demo-current-student.adapter';
import { QuizInfraModule } from './quiz-infra.module';

/** Guia FICTÍCIO FIC-01: tamanho 4, dois domínios de 50%, formatos 3/1 e 4/2. */
const GUIDE = `# Exemplo Fictícia (FIC-01)

## Perfil da prova

| Campo | Valor | Origem |
| --- | --- | --- |
| Provedor | Exemplo | guia oficial |
| Nome da certificação | Certificação Fictícia | guia oficial |
| Código da prova | FIC-01 | guia oficial |
| Versão do guia | ficticia-1 | guia oficial |
| Total de questões da prova | 4 | guia oficial |
| Tamanhos do simulado geral | 4 | decisão da autora: teste |
| Tempo (minutos) | 10 | guia oficial |
| Nota de corte (%) | 50 | decisão da autora: teste |
| Pontuação oficial de aprovação | 500 de 1.000 | guia oficial |

### Tipos de questão

| Nº de alternativas | Nº de corretas | Origem |
| --- | --- | --- |
| 3 | 1 | guia oficial |
| 4 | 2 | guia oficial |

### Domínios e pesos

| Código | Nome | Peso (%) | Origem |
| --- | --- | --- | --- |
| D1 | Domínio 1 | 50 | guia oficial |
| D2 | Domínio 2 | 50 | guia oficial |

## Descrição do conteúdo de cada domínio

### D1: Domínio 1

Texto fictício 1.

### D2: Domínio 2

Texto fictício 2.
`;

describe('QuizInfraModule: wiring ponta a ponta com guia e banco fictícios', () => {
  let dir: string;
  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'quiz-infra-'));
    await writeFile(join(dir, 'exemplo-fic-01.md'), GUIDE);
  });
  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  const fourQuestions = () => ['a-D1', 'b-D1', 'c-D2', 'd-D2'].map((id) => bankQuestion(id, id.split('-')[1]));

  /** `attempts` troca o repositório das tentativas por um em memória (o real é o Prisma, que só o teste de integração do CI exercita); `null` mantém o real. */
  async function build(questions = fourQuestions(), attempts: InMemoryExamAttemptRepository | null = new InMemoryExamAttemptRepository()) {
    const testing = Test.createTestingModule({ imports: [QuizInfraModule] })
      .overrideProvider(DEMO_STUDENT_ENV_TOKEN)
      .useValue({ DEMO_STUDENT_ID: 'aluno-demo' })
      .overrideProvider(GUIDES_DIR_TOKEN)
      .useValue(dir)
      .overrideProvider(PrismaService)
      .useValue({})
      .overrideProvider(QUESTION_BANK_TOKEN)
      .useValue(new InMemoryQuestionBank(questions));
    return (attempts ? testing.overrideProvider(EXAM_ATTEMPT_REPOSITORY_TOKEN).useValue(attempts) : testing).compile();
  }

  it('wires the attempts to the Prisma repository (not to memory): a restart no longer loses them', async () => {
    const moduleRef = await build(fourQuestions(), null);
    expect(moduleRef.get(EXAM_ATTEMPT_REPOSITORY_TOKEN)).toBeInstanceOf(PrismaExamAttemptRepository);
  });

  it('after a restart of the module over the same storage, the attempt is still there and the "seen" questions are remembered', async () => {
    const storage = new InMemoryExamAttemptRepository();
    const first = await build(fourQuestions(), storage);
    const view = (await first.get(StartGeneralExamUseCase).execute({ certificationCode: 'FIC-01', size: 4, mode: 'STUDY' })).getOrThrow();
    await first.close();

    const restarted = await build(fourQuestions(), storage);
    const again = (await restarted.get(GetExamAttemptUseCase).execute({ attemptId: view.attemptId })).getOrThrow();
    expect(again.questions.map((question) => question.id)).toEqual(view.questions.map((question) => question.id));
    expect(again.guideVersion).toBe(view.guideVersion);
  });

  it('starts, answers, confirms and finishes a study attempt through the real adapters', async () => {
    const moduleRef = await build();
    const view = (await moduleRef.get(StartGeneralExamUseCase).execute({ certificationCode: 'FIC-01', size: 4, mode: 'STUDY' })).getOrThrow();
    expect(view.questions).toHaveLength(4);
    expect(view.attemptId).toMatch(/^[0-9a-f-]{36}$/);
    expect(JSON.stringify(view)).not.toContain('isCorrect');
    const first = view.questions[0];
    await moduleRef.get(SelectAnswerUseCase).execute({ attemptId: view.attemptId, questionId: first.id, letter: 'A' });
    const confirmed = (await moduleRef.get(ConfirmAnswerUseCase).execute({ attemptId: view.attemptId, questionId: first.id })).getOrThrow();
    expect(confirmed.feedback.explanation.length).toBeGreaterThan(0);
    const early = await moduleRef.get(FinishExamAttemptUseCase).execute({ attemptId: view.attemptId });
    expect(early.isErr() && early.error.code).toBe('STUDY_INCOMPLETE');
  });

  it('refuses with INSUFFICIENT_DOMAIN_QUESTIONS when the bank is short, through the real wiring', async () => {
    const moduleRef = await build([bankQuestion('a-D1', 'D1')]);
    const result = await moduleRef.get(StartGeneralExamUseCase).execute({ certificationCode: 'FIC-01', size: 4, mode: 'STUDY' });
    expect(result.isErr() && result.error.code).toBe('INSUFFICIENT_DOMAIN_QUESTIONS');
  });
});
