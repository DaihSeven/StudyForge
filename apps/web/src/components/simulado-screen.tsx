'use client';

import { useEffect, useId, useMemo, useReducer, useRef, useState } from 'react';
import type { ExamMode } from '@studyforge/shared/contracts';
import { simuladoFixture, type SimuladoFixture } from '../lib/simulado-fixture';
import { scoreAttempt } from '../lib/simulado-scoring';
import { initialSession, isQuestionLocked, sessionReducer, unansweredCount, type SessionAction, type SessionState } from '../lib/simulado-session';
import { ExamTimer } from './exam-timer';
import { FictitiousNotice } from './fictitious-notice';
import { ModePicker } from './mode-picker';
import { QuestionNavigator } from './question-navigator';
import { QuestionView } from './question-view';
import { ResultView } from './result-view';
import styles from './simulado-screen.module.css';
import { StudyFeedback } from './study-feedback';

interface SimuladoScreenProps {
  readonly fixture?: SimuladoFixture;
  /** Intervalo do cronômetro da prova; só os testes mudam o padrão. */
  readonly tickMs?: number;
}

const plural = (count: number, one: string, many: string) => (count === 1 ? one : many);

/** Estado de tela e composição. As regras dos modos vivem em `lib/simulado-session` (TEMPORÁRIO, Fatia 1). */
export function SimuladoScreen({ fixture = simuladoFixture, tickMs = 1000 }: SimuladoScreenProps) {
  const ids = useId();
  const config = useMemo(() => ({ questions: fixture.questions, durationMinutes: fixture.profile.durationMinutes }), [fixture]);
  const [state, dispatch] = useReducer((current: SessionState, action: SessionAction) => sessionReducer(current, action, config), initialSession);
  const [chosenMode, setChosenMode] = useState<ExamMode>('STUDY');
  const [confirmingFinish, setConfirmingFinish] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const confirmRef = useRef<HTMLHeadingElement>(null);
  const mounted = useRef(false);

  const answering = state.phase === 'ANSWERING';
  const timed = answering && state.mode === 'EXAM';

  useEffect(() => {
    if (!timed) {
      return undefined;
    }
    const timer = setInterval(() => dispatch({ type: 'tick' }), tickMs);
    return () => clearInterval(timer);
  }, [timed, tickMs]);

  // Move o foco para o título da fase ou da questão, sem tirá-lo do lugar na carga inicial.
  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    setConfirmingFinish(false);
    headingRef.current?.focus();
  }, [state.phase, state.currentIndex]);

  useEffect(() => {
    if (confirmingFinish) {
      confirmRef.current?.focus();
    }
  }, [confirmingFinish]);

  const score = useMemo(() => (state.phase === 'RESULT' ? scoreAttempt({ questions: fixture.questions, domains: fixture.profile.domains, passingScorePercent: fixture.profile.passingScorePercent }, state.answers) : null), [fixture, state.phase, state.answers]);
  const question = fixture.questions[state.currentIndex];
  const isStudy = state.mode === 'STUDY';
  const locked = isQuestionLocked(state, question.id);
  const selected = state.answers[question.id] ?? [];
  const isLast = state.currentIndex === fixture.questions.length - 1;
  const blank = unansweredCount(state, config);

  return (
    <div className={styles.page}>
      <section className={styles.band}>
        <div className={styles.bandInner}>
          <h1 className={styles.h1}>Simulado</h1>
          <p className={styles.intro}>Responda no modo estudo ou no modo prova. Nada é salvo: ao recarregar a página, o simulado recomeça.</p>
          <FictitiousNotice notice={fixture.notice} />
        </div>
      </section>

      <div className={styles.content}>
        {state.phase === 'MODE' && (
          <ModePicker fixture={fixture} mode={chosenMode} onModeChange={setChosenMode} onStart={() => dispatch({ type: 'start', mode: chosenMode })} headingRef={headingRef} />
        )}

        {answering && (
          <>
            {timed && state.secondsLeft !== null && (
              <div className={styles.panel}>
                <ExamTimer secondsLeft={state.secondsLeft} />
              </div>
            )}

            <QuestionView
              question={question}
              domainName={fixture.profile.domains.find((domain) => domain.id === question.domainId)?.name ?? ''}
              index={state.currentIndex}
              total={fixture.questions.length}
              selected={selected}
              locked={locked}
              onSelect={(letter) => dispatch({ type: 'select', questionId: question.id, letter })}
              headingRef={headingRef}
            />

            {isStudy && (
              <>
                <div aria-live="polite" aria-atomic="true" className={styles.feedback}>
                  {locked && <StudyFeedback question={question} selected={selected} />}
                </div>
                <div className={styles.bar}>
                  <button
                    type="button"
                    className={`${styles.primary} ${styles.bitcount}`}
                    disabled={!locked && selected.length !== question.type.correct}
                    onClick={() => dispatch(locked ? { type: 'next' } : { type: 'confirm', questionId: question.id })}
                  >
                    {!locked ? 'Confirmar resposta' : isLast ? 'Ver resultado' : 'Próxima questão'}
                  </button>
                </div>
              </>
            )}

            {!isStudy && (
              <div className={styles.panel}>
                <QuestionNavigator questions={fixture.questions} answers={state.answers} currentIndex={state.currentIndex} onGoTo={(index) => dispatch({ type: 'goTo', index })} />
                {!confirmingFinish ? (
                  <div className={styles.bar}>
                    <button type="button" className={styles.secondary} disabled={state.currentIndex === 0} onClick={() => dispatch({ type: 'previous' })}>
                      Questão anterior
                    </button>
                    <button type="button" className={styles.secondary} disabled={isLast} onClick={() => dispatch({ type: 'next' })}>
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
                      <button type="button" className={`${styles.primary} ${styles.bitcount}`} onClick={() => dispatch({ type: 'finish' })}>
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

        {state.phase === 'RESULT' && score && state.mode && (
          <ResultView fixture={fixture} mode={state.mode} score={score} answers={state.answers} timedOut={state.finishedBy === 'TIMEOUT'} onRestart={() => dispatch({ type: 'restart' })} headingRef={headingRef} />
        )}
      </div>
    </div>
  );
}
