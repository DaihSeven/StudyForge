import { ExamAttempt } from '@studyforge/quiz/domain';
import { EntityId } from '@studyforge/shared/domain';
import { fictitiousExam } from '../../testing/exam-fixtures';
import { InMemoryExamAttemptRepository } from './in-memory-exam-attempt.repository';

async function attempt(id: string, studentId = 's1') {
  const { profile, questions } = fictitiousExam();
  return ExamAttempt.start({ id: EntityId.create(id), owner: { kind: 'GENERAL', studentId: EntityId.create(studentId) }, profile, questions, mode: 'STUDY', now: 1 }).getOrThrow();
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
  it('lists only the attempts of the given student', async () => {
    const repository = new InMemoryExamAttemptRepository();
    const mine = await attempt('a1');
    const other = await attempt('a2', 's2');
    await repository.save(mine);
    await repository.save(other);
    expect(await repository.listByStudent('s1')).toEqual([mine]);
    expect(await repository.listByStudent('s2')).toEqual([other]);
    expect(await repository.listByStudent('ninguem')).toEqual([]);
  });
});
