import { createExamAttemptClient, EXAM_ATTEMPTS_ENDPOINT } from '../src/lib/exam-attempt-client';

const progress = { status: 'ANSWERING', answers: {}, confirmed: [], currentIndex: 0, deadlineAt: null, serverNow: 1000 };
const view = {
  attemptId: 'a-1',
  mode: 'STUDY',
  certification: { provider: 'Exemplo', name: 'Fictícia', code: 'FIC-01' },
  guideVersion: 'v1',
  durationMinutes: 30,
  domains: [{ id: 'D1', name: 'Domínio 1' }],
  questions: [{ id: 'q1', domainId: 'D1', format: { alternatives: 2, correct: 1 }, statement: 'E?', alternatives: [{ letter: 'A', text: 'a' }, { letter: 'B', text: 'b' }] }],
  progress,
};
const result = { mode: 'EXAM', finishedBy: 'USER', correct: 0, total: 1, percent: 0, passed: false, passingScorePercent: 70, officialPassingScore: '700 de 1.000', certificationProvider: 'Exemplo', byDomain: [], review: [] };

function fakeFetch(status: number, body: unknown) {
  const calls: { url: string; init: RequestInit }[] = [];
  const impl = (async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    return { ok: status >= 200 && status < 300, status, json: async () => body } as Response;
  }) as unknown as typeof fetch;
  return { impl, calls };
}

describe('createExamAttemptClient', () => {
  it('start: POSTs the mode to /api/exam-attempts and returns the view validated by the contract', async () => {
    const { impl, calls } = fakeFetch(201, view);
    const response = await createExamAttemptClient(impl).start('STUDY');
    expect(calls[0].url).toBe(EXAM_ATTEMPTS_ENDPOINT);
    expect(calls[0].init.method).toBe('POST');
    expect(JSON.parse(calls[0].init.body as string)).toEqual({ mode: 'STUDY' });
    expect(response).toEqual({ ok: true, data: view });
  });

  it('select: PUTs questionId and letter to /:id/answers', async () => {
    const { impl, calls } = fakeFetch(200, progress);
    await createExamAttemptClient(impl).select('a-1', 'q1', 'B');
    expect(calls[0].url).toBe('/api/exam-attempts/a-1/answers');
    expect(calls[0].init.method).toBe('PUT');
    expect(JSON.parse(calls[0].init.body as string)).toEqual({ questionId: 'q1', letter: 'B' });
  });

  it('confirm, finish, read and result use the right method and path', async () => {
    const confirm = fakeFetch(200, { progress, feedback: { questionId: 'q1', isCorrect: true, correctLetters: ['A'], explanation: 'Porque.' } });
    expect((await createExamAttemptClient(confirm.impl).confirm('a-1', 'q1')).ok).toBe(true);
    expect([confirm.calls[0].url, confirm.calls[0].init.method]).toEqual(['/api/exam-attempts/a-1/confirmations', 'POST']);
    const finish = fakeFetch(200, result);
    expect((await createExamAttemptClient(finish.impl).finish('a-1')).ok).toBe(true);
    expect([finish.calls[0].url, finish.calls[0].init.method]).toEqual(['/api/exam-attempts/a-1/finish', 'POST']);
    const read = fakeFetch(200, view);
    await createExamAttemptClient(read.impl).read('a-1');
    expect([read.calls[0].url, read.calls[0].init.method]).toEqual(['/api/exam-attempts/a-1', 'GET']);
    const res = fakeFetch(200, result);
    await createExamAttemptClient(res.impl).result('a-1');
    expect([res.calls[0].url, res.calls[0].init.method]).toEqual(['/api/exam-attempts/a-1/result', 'GET']);
  });

  it('encodes the attempt id in the path', async () => {
    const { impl, calls } = fakeFetch(200, view);
    await createExamAttemptClient(impl).read('a/b?c');
    expect(calls[0].url).toBe('/api/exam-attempts/a%2Fb%3Fc');
  });

  it('turns an API error into { ok: false } with the status, the code and the message of the API', async () => {
    const { impl } = fakeFetch(409, { code: 'ATTEMPT_FINISHED', message: 'This attempt is already finished and cannot change.' });
    expect(await createExamAttemptClient(impl).finish('a-1')).toEqual({
      ok: false,
      status: 409,
      code: 'ATTEMPT_FINISHED',
      message: 'This attempt is already finished and cannot change.',
    });
  });

  it('turns a network failure into API_UNAVAILABLE', async () => {
    const impl = (async () => {
      throw new TypeError('fetch failed');
    }) as unknown as typeof fetch;
    const response = await createExamAttemptClient(impl).start('EXAM');
    expect(response).toMatchObject({ ok: false, status: 0, code: 'API_UNAVAILABLE' });
  });

  it('turns a 5xx without the API JSON (the Next proxy answering) into API_UNAVAILABLE', async () => {
    const impl = (async () => ({ ok: false, status: 502, json: async () => Promise.reject(new Error('not json')) }) as unknown as Response) as unknown as typeof fetch;
    expect(await createExamAttemptClient(impl).start('EXAM')).toMatchObject({ ok: false, status: 502, code: 'API_UNAVAILABLE' });
  });

  it('turns a 4xx without JSON into a generic HTTP_ code', async () => {
    const impl = (async () => ({ ok: false, status: 418, json: async () => Promise.reject(new Error('not json')) }) as unknown as Response) as unknown as typeof fetch;
    expect(await createExamAttemptClient(impl).start('EXAM')).toMatchObject({ ok: false, status: 418, code: 'HTTP_418' });
  });

  it('rejects a response that does not match the contract (INVALID_RESPONSE), including a question that leaks isCorrect', async () => {
    const leaky = { ...view, questions: [{ ...view.questions[0], alternatives: [{ letter: 'A', text: 'a', isCorrect: true }] }] };
    expect(await createExamAttemptClient(fakeFetch(201, leaky).impl).start('STUDY')).toMatchObject({ ok: false, code: 'INVALID_RESPONSE' });
    expect(await createExamAttemptClient(fakeFetch(200, { nope: true }).impl).finish('a-1')).toMatchObject({ ok: false, code: 'INVALID_RESPONSE' });
  });
});
