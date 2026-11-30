import { useId, type Ref } from 'react';
import type { ExamQuestion } from '@studyforge/shared/contracts';
import styles from './simulado-screen.module.css';

interface QuestionViewProps {
  readonly question: ExamQuestion;
  readonly domainName: string;
  readonly index: number;
  readonly total: number;
  readonly selected: readonly string[];
  /** Estudo, depois de confirmar: a resposta trava e a tela mostra as corretas e a escolha do aluno. */
  readonly locked: boolean;
  readonly onSelect: (letter: string) => void;
  readonly headingRef: Ref<HTMLHeadingElement>;
}

export function QuestionView({ question, domainName, index, total, selected, locked, onSelect, headingRef }: QuestionViewProps) {
  const ids = useId();
  const multiple = question.type.correct > 1;
  const hint = `Marque ${question.type.correct} ${question.type.correct === 1 ? 'alternativa' : 'alternativas'}`;
  const full = selected.length >= question.type.correct;

  return (
    <section className={styles.panel} aria-labelledby={`${ids}-heading`}>
      <h2 id={`${ids}-heading`} ref={headingRef} tabIndex={-1} className={styles.h2}>
        {`Questão ${index + 1} de ${total}`}
      </h2>
      <p className={styles.domain}>{`Domínio: ${domainName}`}</p>

      <fieldset className={styles.fieldset} aria-describedby={`${ids}-hint`}>
        <legend className={styles.legend}>{question.statement}</legend>
        <p id={`${ids}-hint`} className={styles.hint}>
          {hint}
        </p>
        <div className={styles.alternatives}>
          {question.alternatives.map((alternative) => {
            const isSelected = selected.includes(alternative.letter);
            const disabled = locked || (multiple && full && !isSelected);
            const right = locked && alternative.isCorrect;
            return (
              <label key={alternative.letter} className={`${styles.alternative} ${right ? styles.alternativeRight : ''}`}>
                <input
                  type={multiple ? 'checkbox' : 'radio'}
                  name={`${ids}-${question.id}`}
                  value={alternative.letter}
                  checked={isSelected}
                  disabled={disabled}
                  onChange={() => onSelect(alternative.letter)}
                />
                <span className={styles.letter}>{alternative.letter}</span>
                <span className={styles.altText}>{alternative.text}</span>
                {right && <span className={styles.badge}>correta</span>}
                {locked && isSelected && <span className={styles.badge}>sua resposta</span>}
              </label>
            );
          })}
        </div>
      </fieldset>
    </section>
  );
}
