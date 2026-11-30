import type { QuestionFeedback } from '@studyforge/shared/contracts';
import styles from './simulado-screen.module.css';

/** Feedback do estudo, exatamente como o servidor devolveu: a tela não decide se acertou nem qual é a correta. */
export function StudyFeedback({ feedback }: { readonly feedback: QuestionFeedback }) {
  return (
    <div className={styles.feedbackBox}>
      <p className={styles.verdict}>
        <strong>{feedback.isCorrect ? 'Correta.' : 'Incorreta.'}</strong>
      </p>
      <p>{`Resposta correta: ${feedback.correctLetters.join(', ')}.`}</p>
      <p>
        <strong>Explicação:</strong> {feedback.explanation}
      </p>
    </div>
  );
}
