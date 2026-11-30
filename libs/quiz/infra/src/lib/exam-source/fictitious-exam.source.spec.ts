import { checkExamComposition } from '@studyforge/quiz/domain';
import { FICTITIOUS_EXAM } from './fictitious-exam.data';
import { FictitiousExamSource } from './fictitious-exam.source';

interface RawExam {
  profile: { domains: { weightPercent: number }[] };
  questions: { explanation?: string; domainId: string; type: { alternatives: number; correct: number } }[];
}
const clone = () => JSON.parse(JSON.stringify(FICTITIOUS_EXAM)) as RawExam;

describe('FictitiousExamSource — o exame fictício movido do web', () => {
  it('loads a profile and 25 questions that pass the domain rules', async () => {
    const { profile, questions } = await new FictitiousExamSource().loadGeneralExam();
    expect(profile.props.certification.provider).toBe('Exemplo');
    expect(profile.props.guideVersion).toBe('ficticia-1');
    expect(questions).toHaveLength(25);
    expect(checkExamComposition(profile, questions, 'GENERAL').isOk()).toBe(true);
  });

  it('keeps the quotas 10/7/5/3 and the formats 4/1 (20) and 5/2 (5) of the old fixture tests', async () => {
    const { profile, questions } = await new FictitiousExamSource().loadGeneralExam();
    expect(profile.props.domains.map((d) => questions.filter((q) => q.props.domainId === d.id).length)).toEqual([10, 7, 5, 3]);
    expect(questions.filter((q) => q.props.format.correct === 1)).toHaveLength(20);
    expect(questions.filter((q) => q.props.format.correct === 2)).toHaveLength(5);
  });

  it('loads once and returns the same data', async () => {
    const source = new FictitiousExamSource();
    expect(await source.loadGeneralExam()).toBe(await source.loadGeneralExam());
  });

  it('fails loudly when a question has no explanation (contract)', async () => {
    const broken = clone();
    delete broken.questions[3].explanation;
    await expect(new FictitiousExamSource(broken).loadGeneralExam()).rejects.toThrow();
  });

  it('fails loudly when the weights do not add up to 100 (domain rule)', async () => {
    const broken = clone();
    broken.profile.domains[0].weightPercent = 10;
    await expect(new FictitiousExamSource(broken).loadGeneralExam()).rejects.toMatchObject({ code: 'INVALID_WEIGHTS_SUM' });
  });

  it('fails loudly when a question points to an unknown domain', async () => {
    const broken = clone();
    broken.questions[0].domainId = 'nao-existe';
    await expect(new FictitiousExamSource(broken).loadGeneralExam()).rejects.toMatchObject({ code: 'UNKNOWN_DOMAIN' });
  });

  it('fails loudly when a question has a format that the profile does not list', async () => {
    const broken = clone();
    broken.questions[0].type = { alternatives: 6, correct: 3 };
    await expect(new FictitiousExamSource(broken).loadGeneralExam()).rejects.toMatchObject({ code: 'FORMAT_NOT_IN_PROFILE' });
  });
});
