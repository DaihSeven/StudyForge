import { isAnswerCorrect } from '../lib/simulado-scoring';
import type { SimuladoQuestion } from '../lib/simulado-types';
import styles from './simulado-screen.module.css';

export function StudyFeedback({ question, selected }: { readonly question: SimuladoQuestion; readonly selected: readonly string[] }) {
  const letters = question.alternatives.filter((alternative) => alternative.isCorrect).map((alternative) => alternative.letter);
  return (
    <div className={styles.feedbackBox}>
      <p className={styles.verdict}>
        <strong>{isAnswerCorrect(question, selected) ? 'Correta.' : 'Incorreta.'}</strong>
      </p>
      <p>{`Resposta correta: ${letters.join(', ')}.`}</p>
      <p>
        <strong>Explicação:</strong> {question.explanation}
      </p>
    </div>
  );
}
