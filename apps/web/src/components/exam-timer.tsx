import styles from './simulado-screen.module.css';

export function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

/** Texto para a região polite: muda só ao cruzar 5 minutos e 1 minuto, nunca a cada segundo. */
export function timeWarning(secondsLeft: number): string {
  if (secondsLeft <= 60) {
    return 'Falta 1 minuto.';
  }
  return secondsLeft <= 300 ? 'Faltam 5 minutos.' : '';
}

export function ExamTimer({ secondsLeft }: { readonly secondsLeft: number }) {
  return (
    <div className={styles.timerBox}>
      <span aria-hidden="true">Tempo restante</span>
      <div role="timer" aria-label="Tempo restante" className={styles.timer}>
        {formatClock(secondsLeft)}
      </div>
      <p aria-live="polite" aria-atomic="true" className={styles.warning}>
        {timeWarning(secondsLeft)}
      </p>
    </div>
  );
}
