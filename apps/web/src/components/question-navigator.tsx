import type { SimuladoAnswers, SimuladoQuestion } from '../lib/simulado-types';
import styles from './simulado-screen.module.css';

interface QuestionNavigatorProps {
  readonly questions: readonly SimuladoQuestion[];
  readonly answers: SimuladoAnswers;
  readonly currentIndex: number;
  readonly onGoTo: (index: number) => void;
}

export function QuestionNavigator({ questions, answers, currentIndex, onGoTo }: QuestionNavigatorProps) {
  return (
    <nav aria-label="Navegação entre questões">
      <ol className={styles.navList}>
        {questions.map((question, index) => {
          const answered = (answers[question.id]?.length ?? 0) > 0;
          const classes = [styles.navButton, answered ? styles.navAnswered : '', index === currentIndex ? styles.navCurrent : ''].join(' ');
          return (
            <li key={question.id}>
              <button
                type="button"
                className={classes}
                aria-label={`Questão ${index + 1}, ${answered ? 'respondida' : 'em branco'}`}
                aria-current={index === currentIndex ? 'true' : undefined}
                onClick={() => onGoTo(index)}
              >
                {index + 1}
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
