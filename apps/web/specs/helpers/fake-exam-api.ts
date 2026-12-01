/**
 * Dublê da API de simulado para os testes do web: responde no formato dos contratos, sem rede e sem importar o quiz.
 * O gabarito vive SÓ aqui (como no servidor): a questão que vai para a tela nunca leva `isCorrect` nem explicação.
 */
const QUESTIONS = [
  { id: 'q1', domainId: 'D1', statement: 'Primeira questão fictícia?', letters: 'ABCD', correct: ['A'] },
  { id: 'q2', domainId: 'D1', statement: 'Segunda questão fictícia?', letters: 'ABCDE', correct: ['B', 'D'] },
  { id: 'q3', domainId: 'D2', statement: 'Terceira questão fictícia?', letters: 'ABCD', correct: ['C'] },
  { id: 'q4', domainId: 'D2', statement: 'Quarta questão fictícia?', letters: 'ABCDE', correct: ['A', 'B'] },
] as const;

export const FAKE_QUESTIONS = QUESTIONS;
export const DOMAIN_NAMES: Record<string, string> = { D1: 'Domínio Um', D2: 'Domínio Dois' };
/** Texto de cada alternativa: "Alt A da q1". */
export const altText = (questionId: string, letter: string) => `Alt ${letter} da ${questionId}`;
export const explanationOf = (questionId: string) => `EXPLICACAO-${questionId}`;

interface FakeState {
  mode: 'STUDY' | 'EXAM';
  answers: Record<string, string[]>;
  confirmed: string[];
  finished: boolean;
  finishedBy: 'USER' | 'TIMEOUT' | null;
  deadlineAt: number | null;
}

export interface FakeCertification {
  readonly code: string;
  readonly name: string;
  readonly provider: string;
  readonly sizes: readonly number[];
}

export const DEFAULT_CERTIFICATIONS: readonly FakeCertification[] = [{ code: 'EXEMPLO-FD', name: 'Certificação Fictícia', provider: 'Exemplo', sizes: [4] }];

export interface FakeExamApi {
  readonly fetch: typeof fetch;
  /** Chamadas a /api/exam-attempts (as de /api/certifications ficam em `certificationCalls`). */
  readonly calls: { method: string; path: string; body: unknown }[];
  readonly certificationCalls: { method: string; path: string }[];
  /** Faz a PRÓXIMA chamada a /api/certifications responder esse erro. */
  failCertificationsNext(status: number, body?: unknown): void;
  /** Domínios sem questões: o próximo início responde 409 com eles (como a API faz). */
  shortages: { domainId: string; domainName: string; quota: number; available: number; missing: number }[] | null;
  /** Relógio do servidor, em ms. */
  now: number;
  /** Faz a PRÓXIMA chamada responder esse erro. */
  failNext(status: number, body?: unknown): void;
  /** Faz a próxima chamada falhar como falha de rede. */
  networkDownNext(): void;
}

export function createFakeExamApi(options: { durationMinutes?: number; passingScorePercent?: number; officialPassingScore?: string; provider?: string; certifications?: readonly FakeCertification[] } = {}): FakeExamApi {
  const certifications = options.certifications ?? DEFAULT_CERTIFICATIONS;
  let chosenCertification = certifications[0];
  let certificationFailure: { status: number; body: unknown } | null = null;
  const durationMinutes = options.durationMinutes ?? 10;
  const cut = options.passingScorePercent ?? 50;
  let state: FakeState | null = null;
  let failure: { status: number; body: unknown } | null = null;
  let networkDown = false;
  const api: FakeExamApi = { now: 1_700_000_000_000, calls: [], certificationCalls: [], shortages: null, failCertificationsNext: (status, body = { code: 'FAKE_ERROR', message: 'Erro simulado.' }) => (certificationFailure = { status, body }), failNext: (status, body = { code: 'FAKE_ERROR', message: 'Erro simulado.' }) => (failure = { status, body }), networkDownNext: () => (networkDown = true), fetch: undefined as unknown as typeof fetch };

  const progress = () => ({
    status: state?.finished ? 'FINISHED' : 'ANSWERING',
    answers: state?.answers ?? {},
    confirmed: state?.confirmed ?? [],
    currentIndex: state?.mode === 'STUDY' ? Math.min(state.confirmed.length, QUESTIONS.length - 1) : 0,
    deadlineAt: state?.deadlineAt ?? null,
    serverNow: api.now,
  });
  const view = () => ({
    attemptId: 'attempt-fake-1',
    mode: state?.mode,
    certification: { provider: chosenCertification.provider, name: chosenCertification.name, code: chosenCertification.code },
    guideVersion: 'ficticia-1',
    durationMinutes,
    domains: Object.entries(DOMAIN_NAMES).map(([id, name]) => ({ id, name })),
    questions: QUESTIONS.map((q) => ({
      id: q.id,
      domainId: q.domainId,
      format: { alternatives: q.letters.length, correct: q.correct.length },
      statement: q.statement,
      alternatives: q.letters.split('').map((letter) => ({ letter, text: altText(q.id, letter) })),
    })),
    progress: progress(),
  });
  const isRight = (q: (typeof QUESTIONS)[number], marked: string[]) => marked.length === q.correct.length && q.correct.every((letter) => marked.includes(letter));
  const feedbackOf = (q: (typeof QUESTIONS)[number]) => ({ questionId: q.id, isCorrect: isRight(q, state?.answers[q.id] ?? []), correctLetters: [...q.correct], explanation: explanationOf(q.id) });
  const result = () => {
    const rows = QUESTIONS.map((q) => ({ q, right: isRight(q, state?.answers[q.id] ?? []) }));
    const correct = rows.filter((r) => r.right).length;
    const exam = state?.mode === 'EXAM';
    return {
      mode: state?.mode,
      finishedBy: state?.finishedBy,
      correct,
      total: QUESTIONS.length,
      percent: Math.round((correct * 100) / QUESTIONS.length),
      passed: exam ? correct * 100 >= cut * QUESTIONS.length : null,
      passingScorePercent: exam ? cut : null,
      officialPassingScore: exam ? (options.officialPassingScore ?? null) : null,
      certificationProvider: exam ? (options.provider ?? 'Exemplo') : null,
      byDomain: ['D1', 'D2'].map((id) => {
        const inDomain = rows.filter((r) => r.q.domainId === id);
        const hits = inDomain.filter((r) => r.right).length;
        return { domainId: id, name: DOMAIN_NAMES[id], correct: hits, total: inDomain.length, percent: Math.round((hits * 100) / inDomain.length) };
      }),
      review: exam ? QUESTIONS.map((q) => ({ ...feedbackOf(q), selectedLetters: state?.answers[q.id] ?? [] })) : null,
    };
  };
  const reply = (status: number, body: unknown) => ({ ok: status >= 200 && status < 300, status, json: async () => body }) as unknown as Response;

  const profileOf = (certification: FakeCertification) => ({
    certification: { provider: certification.provider, name: certification.name, code: certification.code },
    guideVersion: 'ficticia-1',
    totalQuestions: Math.max(...certification.sizes),
    examSizes: [...certification.sizes],
    domains: Object.entries(DOMAIN_NAMES).map(([id, name]) => ({ id, name, description: `Descrição de ${name}`, weightPercent: 50 })),
    questionTypes: [{ alternatives: 4, correct: 1 }, { alternatives: 5, correct: 2 }],
    durationMinutes,
    passingScorePercent: cut,
  });

  (api as { fetch: typeof fetch }).fetch = (async (input: string, init: RequestInit = {}) => {
    const method = init.method ?? 'GET';
    if (String(input).startsWith('/api/certifications')) {
      const certificationPath = String(input).replace('/api/certifications', '') || '/';
      api.certificationCalls.push({ method, path: certificationPath });
      if (certificationFailure) {
        const current = certificationFailure;
        certificationFailure = null;
        return reply(current.status, current.body);
      }
      if (certificationPath === '/') {
        return reply(200, certifications.map(({ code, name, provider }) => ({ code, name, provider, guideVersion: 'ficticia-1' })));
      }
      const found = certifications.find((candidate) => candidate.code === decodeURIComponent(certificationPath.slice(1)));
      return found ? reply(200, profileOf(found)) : reply(404, { code: 'CERTIFICATION_NOT_FOUND', message: 'No guide for the certification.' });
    }
    const path = String(input).replace('/api/exam-attempts', '') || '/';
    const body = init.body ? JSON.parse(init.body as string) : undefined;
    api.calls.push({ method, path, body });
    if (networkDown) {
      networkDown = false;
      throw new TypeError('fetch failed');
    }
    if (failure) {
      const current = failure;
      failure = null;
      return reply(current.status, current.body);
    }
    if (method === 'POST' && path === '/') {
      if (api.shortages) {
        return reply(409, { code: 'INSUFFICIENT_DOMAIN_QUESTIONS', message: 'Not enough questions in the bank.', shortages: api.shortages });
      }
      chosenCertification = certifications.find((candidate) => candidate.code === body.certificationCode) ?? certifications[0];
      state = { mode: body.mode, answers: {}, confirmed: [], finished: false, finishedBy: null, deadlineAt: body.mode === 'EXAM' ? api.now + durationMinutes * 60_000 : null };
      return reply(201, view());
    }
    if (!state) {
      return reply(404, { code: 'ATTEMPT_NOT_FOUND', message: 'Exam attempt not found.' });
    }
    if (method === 'PUT' && path.endsWith('/answers')) {
      const q = QUESTIONS.find((candidate) => candidate.id === body.questionId);
      if (!q || state.finished) {
        return reply(409, { code: 'ATTEMPT_FINISHED', message: 'This attempt is already finished and cannot change.' });
      }
      const marked = state.answers[q.id] ?? [];
      if (q.correct.length === 1) {
        state.answers[q.id] = [body.letter];
      } else if (marked.includes(body.letter)) {
        state.answers[q.id] = marked.filter((letter) => letter !== body.letter);
      } else if (marked.length < q.correct.length) {
        state.answers[q.id] = [...marked, body.letter];
      }
      return reply(200, progress());
    }
    if (method === 'POST' && path.endsWith('/confirmations')) {
      const q = QUESTIONS.find((candidate) => candidate.id === body.questionId) as (typeof QUESTIONS)[number];
      state.confirmed.push(q.id);
      return reply(200, { progress: progress(), feedback: feedbackOf(q) });
    }
    if (method === 'POST' && path.endsWith('/finish')) {
      state.finished = true;
      state.finishedBy = state.deadlineAt !== null && api.now >= state.deadlineAt ? 'TIMEOUT' : 'USER';
      return reply(200, result());
    }
    return reply(404, { code: 'ATTEMPT_NOT_FOUND', message: 'Exam attempt not found.' });
  }) as typeof fetch;
  return api;
}
