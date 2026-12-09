import { ExamAttempt } from '@studyforge/quiz/domain';
import { newAttempt, studied, T0 } from '../../testing/exam-attempt-repository.contract';
import { StoredAttemptInvalidError, fromRecord, toRecord } from './exam-attempt-record.mapper';

/** Passa pelo JSON de verdade, como o banco faz: o que sai não pode depender de instância, de classe nem de `undefined`. */
const throughJson = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
/** A linha como o banco devolve: datas continuam Date, as colunas Json voltam do JSON. */
const asRow = (record: ReturnType<typeof toRecord>) => ({
  ...record,
  answers: throughJson(record.answers),
  confirmed: throughJson(record.confirmed),
  profileSnapshot: throughJson(record.profileSnapshot),
  questionsSnapshot: throughJson(record.questionsSnapshot),
});

describe('exam-attempt-record.mapper', () => {
  it('maps a general attempt to a record with no organization and back to the same state', () => {
    const original = studied(newAttempt('a1', { studentId: 'aluno-1' }), 2);
    const record = toRecord(original);
    expect(record).toMatchObject({ id: 'a1', ownerKind: 'GENERAL', studentId: 'aluno-1', organizationId: null, certificationCode: 'FIC-01', guideVersion: 'ficticia-1', mode: 'STUDY', deadlineAt: null, finishedAt: null, finishedBy: null });
    expect(fromRecord(asRow(record)).state).toEqual(original.state);
  });

  it('maps a mentor attempt with its organizationId and back', () => {
    const original = newAttempt('m1', { studentId: 'aluno-1', organizationId: 'org-9' });
    const record = toRecord(original);
    expect(record).toMatchObject({ ownerKind: 'MENTOR', organizationId: 'org-9' });
    expect(fromRecord(asRow(record)).state.owner).toMatchObject({ kind: 'MENTOR', organizationId: { value: 'org-9' } });
  });

  it('stores times as Date and reads them back as milliseconds, including deadline and finish', () => {
    const finished = newAttempt('e1', { mode: 'EXAM' }).finish(T0 + 5).getOrThrow();
    const record = toRecord(finished);
    expect(record.startedAt).toEqual(new Date(T0));
    expect(record.deadlineAt).toEqual(new Date(finished.state.deadlineAt as number));
    expect(record).toMatchObject({ finishedAt: new Date(T0 + 5), finishedBy: 'USER' });
    const restored = fromRecord(asRow(record));
    expect(restored.state).toEqual(finished.state);
  });

  it('keeps the profile and the question snapshot as plain data, with the answer key and explanation', () => {
    const record = toRecord(newAttempt('s1'));
    expect(JSON.stringify(record.profileSnapshot)).toContain('"guideVersion":"ficticia-1"');
    expect(record.questionsSnapshot).toHaveLength(4);
    expect(record.questionsSnapshot[0]).toMatchObject({ id: 'a-D1', explanation: 'Explicação de a-D1.', alternatives: [{ letter: 'A', isCorrect: true }, expect.anything(), expect.anything()] });
  });

  it('does not share references with the attempt (the snapshot is a copy)', () => {
    const original = newAttempt('c1');
    const record = toRecord(original);
    (record.questionsSnapshot[0] as { statement: string }).statement = 'mudou';
    expect(original.state.questions[0].props.statement).toBe('Enunciado de a-D1?');
  });

  it('fails with the attempt id when the stored snapshot is damaged', () => {
    const record = asRow(toRecord(newAttempt('x1')));
    expect(() => fromRecord({ ...record, profileSnapshot: { certification: null } })).toThrow(StoredAttemptInvalidError);
    expect(() => fromRecord({ ...record, questionsSnapshot: 'lixo' })).toThrow(/x1/);
    expect(() => fromRecord({ ...record, startedAt: new Date(T0), finishedAt: new Date(T0), finishedBy: null })).toThrow(StoredAttemptInvalidError);
    expect(() => fromRecord({ ...record, ownerKind: 'MENTOR', organizationId: null })).toThrow(StoredAttemptInvalidError);
  });

  it('the restored attempt is a real aggregate (keeps working)', () => {
    const restored = fromRecord(asRow(toRecord(newAttempt('k1'))));
    expect(restored).toBeInstanceOf(ExamAttempt);
  });
});
