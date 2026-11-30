import { useId, type Ref } from 'react';
import type { ExamMode } from '@studyforge/shared/contracts';
import type { SimuladoFixture } from '../lib/simulado-fixture';
import styles from './simulado-screen.module.css';

interface ModePickerProps {
  readonly fixture: SimuladoFixture;
  readonly mode: ExamMode;
  readonly onModeChange: (mode: ExamMode) => void;
  readonly onStart: () => void;
  readonly headingRef: Ref<HTMLHeadingElement>;
}

export function ModePicker({ fixture, mode, onModeChange, onStart, headingRef }: ModePickerProps) {
  const ids = useId();
  const options: { value: ExamMode; label: string; description: string }[] = [
    {
      value: 'STUDY',
      label: 'Modo estudo',
      description: 'Feedback logo após cada resposta, com a alternativa correta e a explicação. A resposta trava depois do feedback, sem limite de tempo.',
    },
    {
      value: 'EXAM',
      label: 'Modo prova',
      description: `Feedback só ao finalizar. Você tem ${fixture.profile.durationMinutes} minutos, com envio automático ao esgotar o tempo, e pode mudar as respostas até finalizar.`,
    },
  ];

  return (
    <section className={styles.panel} aria-labelledby={`${ids}-heading`}>
      <h2 id={`${ids}-heading`} ref={headingRef} tabIndex={-1} className={styles.h2}>
        Escolha o modo
      </h2>
      <p className={styles.meta}>{`${fixture.profile.certification.name} (${fixture.profile.certification.code}) · ${fixture.questions.length} questões`}</p>

      <fieldset className={styles.fieldset}>
        <legend className={styles.legend}>Modo do simulado</legend>
        <div className={styles.options}>
          {options.map((option) => (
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
        <button type="button" className={`${styles.primary} ${styles.bitcount}`} onClick={onStart}>
          Iniciar simulado
        </button>
      </div>
    </section>
  );
}
