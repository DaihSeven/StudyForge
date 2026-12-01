'use client';

import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import type { AttemptProgress, DomainShortage, ExamAttemptResult, ExamAttemptView, QuestionFeedback, StartGeneralExamRequest } from '@studyforge/shared/contracts';
import { createCertificationsClient } from '../lib/certifications-client';
import { createExamAttemptClient, type ApiResult } from '../lib/exam-attempt-client';
import { ExamSetup } from './exam-setup';
import { ExamTimer } from './exam-timer';
import { QuestionNavigator } from './question-navigator';
import { QuestionView } from './question-view';
import { ResultView } from './result-view';
import styles from './simulado-screen.module.css';
import { StudyFeedback } from './study-feedback';

interface SimuladoScreenProps {
  /** Só os testes passam: troca o `fetch`. */
  readonly fetchImpl?: typeof fetch;
  /** Intervalo do cronômetro da prova; só os testes mudam o padrão. */
  readonly tickMs?: number;
}

type Phase = 'SETUP' | 'ANSWERING' | 'RESULT';

const plural = (count: number, one: string, many: string) => (count === 1 ? one : many);

/** Texto da recusa quando o banco não tem questões suficientes: uma linha por domínio que falta, cada um com a sua falta. */
function shortageSummary(size: number, shortages: readonly DomainShortage[]): string {
  return `O simulado de ${size} questões não pode ser montado agora: o banco ainda não tem questões suficientes em ${shortages.length} ${plural(shortages.length, 'domínio', 'domínios')}.`;
}

/**
 * Estado de tela e composição. NENHUMA regra de simulado vive aqui: a tentativa mora no servidor (quiz) e a tela só envia
 * o que o aluno fez e mostra o que voltou (andamento, feedback, resultado), tudo validado pelos contratos. O cronômetro é
 * só exibição: o prazo é do servidor, e quando o tempo acaba a tela pede a finalização.
 */
export function SimuladoScreen({ fetchImpl, tickMs = 1000 }: SimuladoScreenProps) {
  const ids = useId();
  const client = useMemo(() => createExamAttemptClient(fetchImpl), [fetchImpl]);
  const certificationsClient = useMemo(() => createCertificationsClient(fetchImpl), [fetchImpl]);
  const [phase, setPhase] = useState<Phase>('SETUP');
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shortages, setShortages] = useState<{ readonly size: number; readonly items: readonly DomainShortage[] } | null>(null);
  const [view, setView] = useState<ExamAttemptView | null>(null);
  const [progress, setProgress] = useState<AttemptProgress | null>(null);
  const [receivedAt, setReceivedAt] = useState(0);
  const [feedback, setFeedback] = useState<Record<string, QuestionFeedback>>({});
  const [viewIndex, setViewIndex] = useState(0);
  const [result, setResult] = useState<ExamAttemptResult | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [confirmingFinish, setConfirmingFinish] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const confirmRef = useRef<HTMLHeadingElement>(null);
  const mounted = useRef(false);
  const requestInFlight = useRef(false);

  const isStudy = view?.mode === 'STUDY';
  const timed = phase === 'ANSWERING' && view?.mode === 'EXAM' && progress?.deadlineAt != null;

  const applyProgress = useCallback((next: AttemptProgress) => {
    setProgress(next);
    setReceivedAt(Date.now());
  }, []);

  const showResult = useCallback((next: ExamAttemptResult) => {
    setResult(next);
    setPhase('RESULT');
    setSecondsLeft(null);
  }, []);

  /** Tentativa já finalizada no servidor (prazo, outra aba): busca o resultado em vez de mostrar erro. */
  const loadResult = useCallback(
    async (attemptId: string) => {
      const response = await client.result(attemptId);
      if (response.ok) {
        showResult(response.data);
      } else {
        setError(response.message);
      }
    },
    [client, showResult],
  );

  const handleFailure = useCallback(
    async (failure: Extract<ApiResult<unknown>, { ok: false }>, attemptId: string) => {
      if (failure.code === 'ATTEMPT_FINISHED' || failure.code === 'DEADLINE_PASSED') {
        await loadResult(attemptId);
        return;
      }
      setError(failure.message);
    },
    [loadResult],
  );

  const finish = useCallback(async () => {
    if (!view || requestInFlight.current) {
      return;
    }
    requestInFlight.current = true;
    setError(null);
    const response = await client.finish(view.attemptId);
    requestInFlight.current = false;
    if (response.ok) {
      showResult(response.data);
    } else {
      await handleFailure(response, view.attemptId);
    }
  }, [client, handleFailure, showResult, view]);
  const finishRef = useRef(finish);
  finishRef.current = finish;

  async function start(request: StartGeneralExamRequest) {
    setStarting(true);
    setError(null);
    setShortages(null);
    const response = await client.start(request);
    setStarting(false);
    if (!response.ok) {
      if (response.shortages) {
        setShortages({ size: request.size, items: response.shortages });
      } else {
        setError(response.message);
      }
      return;
    }
    setView(response.data);
    applyProgress(response.data.progress);
    setFeedback({});
    setResult(null);
    setViewIndex(response.data.progress.currentIndex);
    setPhase('ANSWERING');
  }

  async function select(questionId: string, letter: string) {
    if (!view) {
      return;
    }
    setError(null);
    const response = await client.select(view.attemptId, questionId, letter);
    if (response.ok) {
      applyProgress(response.data);
    } else {
      await handleFailure(response, view.attemptId);
    }
  }

  async function confirm(questionId: string) {
    if (!view) {
      return;
    }
    setError(null);
    const response = await client.confirm(view.attemptId, questionId);
    if (response.ok) {
      applyProgress(response.data.progress);
      setFeedback((current) => ({ ...current, [questionId]: response.data.feedback }));
    } else {
      await handleFailure(response, view.attemptId);
    }
  }

  function restart() {
    setPhase('SETUP');
    setShortages(null);
    setView(null);
    setProgress(null);
    setResult(null);
    setFeedback({});
    setError(null);
    setViewIndex(0);
    setConfirmingFinish(false);
  }

  // Cronômetro só de exibição: conta a partir do prazo e do relógio que o SERVIDOR mandou, e pede a finalização ao zerar.
  useEffect(() => {
    if (!timed || !progress || progress.deadlineAt === null) {
      return undefined;
    }
    const { deadlineAt, serverNow } = progress;
    const remaining = () => Math.max(0, Math.ceil((deadlineAt - serverNow - (Date.now() - receivedAt)) / 1000));
    setSecondsLeft(remaining());
    const timer = setInterval(() => {
      const left = remaining();
      setSecondsLeft(left);
      if (left <= 0) {
        void finishRef.current();
      }
    }, tickMs);
    return () => clearInterval(timer);
  }, [timed, progress, receivedAt, tickMs]);

  // Move o foco para o título da fase ou da questão, sem tirá-lo do lugar na carga inicial.
  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    setConfirmingFinish(false);
    headingRef.current?.focus();
  }, [phase, viewIndex]);

  useEffect(() => {
    if (confirmingFinish) {
      confirmRef.current?.focus();
    }
  }, [confirmingFinish]);

  const question = view?.questions[viewIndex];
  const selected = question ? (progress?.answers[question.id] ?? []) : [];
  const locked = !!question && !!progress?.confirmed.includes(question.id);
  const isLast = !!view && viewIndex === view.questions.length - 1;
  const blank = view && progress ? view.questions.filter((item) => (progress.answers[item.id]?.length ?? 0) === 0).length : 0;
  const stepEnd = isStudy ? (progress?.currentIndex ?? 0) : viewIndex;

  return (
    <div className={styles.page}>
      <section className={styles.band}>
        <div className={styles.bandInner}>
          <h1 className={styles.h1}>Simulado</h1>
          <p className={styles.intro}>Escolha a certificação, o tamanho e o modo (estudo ou prova). As questões são sorteadas do banco a cada tentativa. Ao recarregar a página, o simulado recomeça.</p>
        </div>
      </section>

      <div className={styles.content}>
        {error && (
          <p role="alert" className={styles.error}>
            {error}
          </p>
        )}

        {shortages && (
          <div role="alert" className={styles.error}>
            <p>{shortageSummary(shortages.size, shortages.items)}</p>
            <ul>
              {shortages.items.map((item) => (
                <li key={item.domainId}>{`${item.domainName}: faltam ${item.missing} ${plural(item.missing, 'questão', 'questões')} (há ${item.available}, são necessárias ${item.quota}).`}</li>
              ))}
            </ul>
            <p>Escolha outro tamanho ou outra certificação, ou peça ao admin para completar o banco.</p>
          </div>
        )}

        {phase === 'SETUP' && <ExamSetup client={certificationsClient} busy={starting} onStart={(request) => void start(request)} headingRef={headingRef} />}

        {phase === 'ANSWERING' && view && progress && question && (
          <>
            <p className={styles.meta}>{`${view.certification.name} (${view.certification.code}) · ${view.questions.length} ${plural(view.questions.length, 'questão', 'questões')}${view.mode === 'EXAM' ? ` · ${view.durationMinutes} minutos` : ''}`}</p>

            {timed && secondsLeft !== null && (
              <div className={styles.panel}>
                <ExamTimer secondsLeft={secondsLeft} />
              </div>
            )}

            <QuestionView
              question={question}
              domainName={view.domains.find((domain) => domain.id === question.domainId)?.name ?? ''}
              index={viewIndex}
              total={view.questions.length}
              selected={selected}
              locked={locked}
              correctLetters={feedback[question.id]?.correctLetters ?? []}
              onSelect={(letter) => void select(question.id, letter)}
              headingRef={headingRef}
            />

            {isStudy && (
              <>
                <div aria-live="polite" aria-atomic="true" className={styles.feedback}>
                  {locked && feedback[question.id] && <StudyFeedback feedback={feedback[question.id]} />}
                </div>
                <div className={styles.bar}>
                  <button
                    type="button"
                    className={`${styles.primary} ${styles.bitcount}`}
                    disabled={!locked && selected.length !== question.format.correct}
                    onClick={() => {
                      if (!locked) {
                        void confirm(question.id);
                      } else if (isLast) {
                        void finish();
                      } else {
                        setViewIndex(stepEnd);
                      }
                    }}
                  >
                    {!locked ? 'Confirmar resposta' : isLast ? 'Ver resultado' : 'Próxima questão'}
                  </button>
                </div>
              </>
            )}

            {!isStudy && (
              <div className={styles.panel}>
                <QuestionNavigator questions={view.questions} answers={progress.answers} currentIndex={viewIndex} onGoTo={setViewIndex} />
                {!confirmingFinish ? (
                  <div className={styles.bar}>
                    <button type="button" className={styles.secondary} disabled={viewIndex === 0} onClick={() => setViewIndex(viewIndex - 1)}>
                      Questão anterior
                    </button>
                    <button type="button" className={styles.secondary} disabled={isLast} onClick={() => setViewIndex(viewIndex + 1)}>
                      Próxima questão
                    </button>
                    <span className={styles.spacer} />
                    <button type="button" className={`${styles.primary} ${styles.bitcount}`} onClick={() => setConfirmingFinish(true)}>
                      Finalizar simulado
                    </button>
                  </div>
                ) : (
                  <section className={styles.confirm} aria-labelledby={`${ids}-confirm`}>
                    <h3 id={`${ids}-confirm`} ref={confirmRef} tabIndex={-1} className={styles.h3}>
                      Enviar o simulado?
                    </h3>
                    <p>
                      {blank === 0
                        ? 'Todas as questões foram respondidas.'
                        : `Você deixou ${blank} ${plural(blank, 'questão', 'questões')} em branco. ${plural(blank, 'Ela conta', 'Elas contam')} como ${plural(blank, 'errada', 'erradas')}.`}{' '}
                      Depois de enviado, o simulado não pode ser alterado.
                    </p>
                    <div className={styles.bar}>
                      <button type="button" className={`${styles.primary} ${styles.bitcount}`} onClick={() => void finish()}>
                        Confirmar envio
                      </button>
                      <button type="button" className={styles.secondary} onClick={() => setConfirmingFinish(false)}>
                        Voltar às questões
                      </button>
                    </div>
                  </section>
                )}
              </div>
            )}
          </>
        )}

        {phase === 'RESULT' && result && view && <ResultView result={result} questions={view.questions} onRestart={restart} headingRef={headingRef} />}
      </div>
    </div>
  );
}
