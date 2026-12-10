import { examAttemptRepositoryContract } from '../../testing/exam-attempt-repository.contract';
import { InMemoryExamAttemptRepository } from './in-memory-exam-attempt.repository';

examAttemptRepositoryContract('InMemoryExamAttemptRepository', async () => {
  const repository = new InMemoryExamAttemptRepository();
  return { repository, restart: () => repository };
});
