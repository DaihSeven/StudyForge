import { Test } from '@nestjs/testing';
import { ConfirmAnswerUseCase, FinishExamAttemptUseCase, StartExamAttemptUseCase, SelectAnswerUseCase } from '@studyforge/quiz/application';
import { DEMO_STUDENT_ENV_TOKEN } from './runtime/demo-current-student.adapter';
import { QuizInfraModule } from './quiz-infra.module';

describe('QuizInfraModule — wiring ponta a ponta com o exame fictício', () => {
  async function build() {
    const moduleRef = await Test.createTestingModule({ imports: [QuizInfraModule] })
      .overrideProvider(DEMO_STUDENT_ENV_TOKEN)
      .useValue({ DEMO_STUDENT_ID: 'aluno-demo' })
      .compile();
    return moduleRef;
  }

  it('starts, answers, confirms and finishes a study attempt through the real adapters', async () => {
    const moduleRef = await build();
    const view = (await moduleRef.get(StartExamAttemptUseCase).execute({ mode: 'STUDY' })).getOrThrow();
    expect(view.questions).toHaveLength(25);
    expect(view.attemptId).toMatch(/^[0-9a-f-]{36}$/);
    expect(JSON.stringify(view)).not.toContain('isCorrect');
    const first = view.questions[0];
    await moduleRef.get(SelectAnswerUseCase).execute({ attemptId: view.attemptId, questionId: first.id, letter: 'A' });
    const confirmed = (await moduleRef.get(ConfirmAnswerUseCase).execute({ attemptId: view.attemptId, questionId: first.id })).getOrThrow();
    expect(confirmed.feedback.explanation.length).toBeGreaterThan(0);
    const early = await moduleRef.get(FinishExamAttemptUseCase).execute({ attemptId: view.attemptId });
    expect(early.isErr() && early.error.code).toBe('STUDY_INCOMPLETE');
  });
});
