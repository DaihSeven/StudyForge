import { useId, type Ref } from 'react';
import type { ExamMode } from '@studyforge/shared/contracts';
import styles from './simulado-screen.module.css';

interface ModePickerProps {
  readonly mode: ExamMode;
  readonly busy: boolean;
  readonly onModeChange: (mode: ExamMode) => void;
  readonly onStart: () => void;
  readonly headingRef: Ref<HTMLHeadingElement>;
}

const OPTIONS: { value: ExamMode; label: string; description: string }[] = [
  {
    value: 'STUDY',
    label: 'Modo estudo',
    description: 'Feedback logo após cada resposta, com a alternativa correta e a explicação. A resposta trava depois do feedback, sem limite de tempo.',
  },
  {
    value: 'EXAM',
    label: 'Modo prova',
    description: 'Feedback só ao finalizar. O tempo é o da prova, proporcional ao número de questões, com envio automático ao esgotar o tempo, e você pode mudar as respostas até finalizar.',
  },
];

export function ModePicker({ mode, busy, onModeChange, onStart, headingRef }: ModePickerProps) {
  const ids = useId();

  return (
    <section className={styles.panel} aria-labelledby={`${ids}-heading`}>
      <h2 id={`${ids}-heading`} ref={headingRef} tabIndex={-1} className={styles.h2}>
        Escolha o modo
      </h2>

      <fieldset className={styles.fieldset}>
        <legend className={styles.legend}>Modo do simulado</legend>
        <div className={styles.options}>
          {OPTIONS.map((option) => (
            <div key={option.value} className={styles.option}>
              <label className={styles.optionLabel}>
                <input
                  type="radio"
                  name={`${ids}-mode`}
                  value={option.value}
                  checked={mode === option.value}
                  aria-describedby={`${ids}-${option.value}`}
                  onChange={() => onModeChange(option.value)}
                />
                {option.label}
              </label>
              <p id={`${ids}-${option.value}`} className={styles.optionDesc}>
                {option.description}
              </p>
            </div>
          ))}
        </div>
      </fieldset>

      <div className={styles.bar}>
        <button type="button" className={`${styles.primary} ${styles.bitcount}`} disabled={busy} onClick={onStart}>
          Iniciar simulado
        </button>
      </div>
    </section>
  );
}
