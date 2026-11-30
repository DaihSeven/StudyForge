import { ExamAttempt } from '@studyforge/quiz/domain';
import { EntityId } from '@studyforge/shared/domain';
import { FictitiousExamSource } from '../exam-source/fictitious-exam.source';
import { InMemoryExamAttemptRepository } from './in-memory-exam-attempt.repository';

async function attempt(id: string) {
  const { profile, questions } = await new FictitiousExamSource().loadGeneralExam();
  return ExamAttempt.start({ id: EntityId.create(id), owner: { kind: 'GENERAL', studentId: EntityId.create('s1') }, profile, questions, mode: 'STUDY', now: 1 }).getOrThrow();
}

describe('InMemoryExamAttemptRepository', () => {
  it('saves and finds an attempt by id', async () => {
    const repository = new InMemoryExamAttemptRepository();
    const saved = await attempt('a1');
    await repository.save(saved);
    expect(await repository.findById(EntityId.create('a1'))).toBe(saved);
  });
  it('returns null for an unknown id', async () => {
    expect(await new InMemoryExamAttemptRepository().findById(EntityId.create('nope'))).toBeNull();
  });
  it('replaces the attempt on a second save with the same id', async () => {
    const repository = new InMemoryExamAttemptRepository();
    const first = await attempt('a1');
    const changed = first.select(first.state.questions[0].props.id, 'A', 2).getOrThrow();
    await repository.save(first);
    await repository.save(changed);
    expect(await repository.findById(EntityId.create('a1'))).toBe(changed);
  });
});
