import { LoadGuidesUseCase, LoadQuestionBankUseCase, StartGeneralExamUseCase } from '@studyforge/quiz/application';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { FileSystemGuideSource } from '../guide/file-system-guide.source';
import { InMemoryExamAttemptRepository } from '../exam-attempt/in-memory-exam-attempt.repository';
import { AttemptHistorySeenQuestions } from './attempt-history-seen-questions';
import { InMemoryQuestionBank } from './in-memory-question-bank';
import { CryptoRandomSource } from '../runtime/crypto-random-source.adapter';

/** Os arquivos FICTÍCIOS de docs/exemplos/banco-geral (guia e questões) precisam estar válidos: são o que o passo a passo do README manda usar. */
const EXAMPLE_DIR = resolve(__dirname, '../../../../../../docs/exemplos/banco-geral');

async function setup() {
  const router = (await new LoadGuidesUseCase(new FileSystemGuideSource(resolve(EXAMPLE_DIR, 'guias'))).execute()).getOrThrow();
  const bank = new InMemoryQuestionBank();
  const file = JSON.parse(readFileSync(resolve(EXAMPLE_DIR, 'questoes-exemplo.json'), 'utf8')) as { questions: unknown[] };
  return { router, bank, file, loader: new LoadQuestionBankUseCase(router, bank) };
}

describe('arquivos de exemplo do banco geral (fictícios)', () => {
  it('the example guide loads as the certification FIC-01', async () => {
    const { router } = await setup();
    expect(router.list().map((profile) => profile.props.certification.code)).toEqual(['FIC-01']);
  });

  it('every question of the example file is accepted (dry-run first, then apply) and reloading changes nothing', async () => {
    const { loader, bank, file } = await setup();
    const dry = await loader.execute({ questions: file.questions, apply: false });
    expect(dry).toMatchObject({ applied: false, total: 16, accepted: 16, created: 16, rejected: [] });
    expect(bank.size).toBe(0);
    expect(await loader.execute({ questions: file.questions, apply: true })).toMatchObject({ created: 16, rejected: [] });
    expect(bank.size).toBe(16);
    expect(await loader.execute({ questions: file.questions, apply: true })).toMatchObject({ created: 0, updated: 0, unchanged: 16 });
  });

  it('the example bank is enough for both sizes of the example guide (5 and 10)', async () => {
    const { router, bank, file, loader } = await setup();
    await loader.execute({ questions: file.questions, apply: true });
    const attempts = new InMemoryExamAttemptRepository();
    const start = new StartGeneralExamUseCase(
      router,
      bank,
      new AttemptHistorySeenQuestions(attempts),
      attempts,
      { generate: () => `a-${Math.random()}` },
      { nowMs: () => 1 },
      { studentId: () => 'aluno-exemplo' },
      new CryptoRandomSource(),
    );
    for (const size of [5, 10]) {
      const view = (await start.execute({ certificationCode: 'FIC-01', size, mode: 'STUDY' })).getOrThrow();
      expect(view.questions).toHaveLength(size);
    }
  });
});
