import { ExamAttempt, ExamProfile, ExamQuestion } from '@studyforge/quiz/domain';
import { EntityId } from '@studyforge/shared/domain';
import { fictitiousProfile, questionProps } from '../../testing/exam-fixtures';
import { InMemoryExamAttemptRepository } from '../exam-attempt/in-memory-exam-attempt.repository';
import { AttemptHistorySeenQuestions } from './attempt-history-seen-questions';

async function save(repository: InMemoryExamAttemptRepository, attemptId: string, studentId: string, ids: string[], profile: ExamProfile = fictitiousProfile()) {
  const questions = ids.map((id, index) => ExamQuestion.create(questionProps(id, index < 2 ? 'D1' : 'D2', { certificationCode: profile.props.certification.code }), profile).getOrThrow());
  await repository.save(ExamAttempt.start({ id: EntityId.create(attemptId), owner: { kind: 'GENERAL', studentId: EntityId.create(studentId) }, profile, questions, mode: 'STUDY', now: 1 }).getOrThrow());
}

describe('AttemptHistorySeenQuestions', () => {
  it('is empty for a student with no attempts', async () => {
    const seen = new AttemptHistorySeenQuestions(new InMemoryExamAttemptRepository());
    expect(await seen.idsSeenBy('s1', 'FIC-01')).toEqual(new Set());
  });

  it('collects the ids of every attempt the student started in that certification, finished or not', async () => {
    const repository = new InMemoryExamAttemptRepository();
    await save(repository, 'a1', 's1', ['q1a', 'q1b', 'q2a', 'q2b']);
    await save(repository, 'a2', 's1', ['x1a', 'x1b', 'x2a', 'x2b']);
    expect(await new AttemptHistorySeenQuestions(repository).idsSeenBy('s1', 'FIC-01')).toEqual(new Set(['q1a', 'q1b', 'q2a', 'q2b', 'x1a', 'x1b', 'x2a', 'x2b']));
  });

  it("does not count another student's attempts", async () => {
    const repository = new InMemoryExamAttemptRepository();
    await save(repository, 'a1', 'outro', ['q1a', 'q1b', 'q2a', 'q2b']);
    expect((await new AttemptHistorySeenQuestions(repository).idsSeenBy('s1', 'FIC-01')).size).toBe(0);
  });

  it("does not count attempts of another certification (the code is compared normalized)", async () => {
    const repository = new InMemoryExamAttemptRepository();
    const other = ExamProfile.create({ ...fictitiousProfile().props, certification: { provider: 'Exemplo', name: 'Outra', code: 'FIC-02' } }).getOrThrow();
    await save(repository, 'a1', 's1', ['q1a', 'q1b', 'q2a', 'q2b'], other);
    const seen = new AttemptHistorySeenQuestions(repository);
    expect((await seen.idsSeenBy('s1', 'FIC-01')).size).toBe(0);
    expect((await seen.idsSeenBy('s1', ' fic-02 ')).size).toBe(4);
  });
});
