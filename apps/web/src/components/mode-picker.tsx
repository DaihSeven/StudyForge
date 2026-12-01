import { useId } from 'react';
import type { ExamMode } from '@studyforge/shared/contracts';
import styles from './simulado-screen.module.css';

interface ModePickerProps {
  readonly mode: ExamMode;
  readonly onModeChange: (mode: ExamMode) => void;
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

/** Escolha do modo (estudo ou prova). Só o grupo de opções: o título, a certificação, o tamanho e o botão ficam em `ExamSetup`. */
export function ModePicker({ mode, onModeChange }: ModePickerProps) {
  const ids = useId();

  return (
    <fieldset className={styles.fieldset}>
      <legend className={styles.legend}>Modo do simulado</legend>
      <div className={styles.options}>
        {OPTIONS.map((option) => (
          <div key={option.value} className={styles.option}>
            <label className={styles.optionLabel}>
              <input type="radio" name={`${ids}-mode`} value={option.value} checked={mode === option.value} aria-describedby={`${ids}-${option.value}`} onChange={() => onModeChange(option.value)} />
              {option.label}
            </label>
            <p id={`${ids}-${option.value}`} className={styles.optionDesc}>
              {option.description}
            </p>
          </div>
        ))}
      </div>
    </fieldset>
  );
}
