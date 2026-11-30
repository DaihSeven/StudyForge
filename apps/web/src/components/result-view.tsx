import { useId, type Ref } from 'react';
import type { ExamAnswers, ExamMode, ExamResult } from '@studyforge/shared/contracts';
import type { SimuladoFixture } from '../lib/simulado-fixture';
import { isAnswerCorrect } from '../lib/simulado-scoring';
import styles from './simulado-screen.module.css';

interface ResultViewProps {
  readonly fixture: SimuladoFixture;
  readonly mode: ExamMode;
  readonly score: ExamResult;
  readonly answers: ExamAnswers;
  readonly timedOut: boolean;
  readonly onRestart: () => void;
  readonly headingRef: Ref<HTMLHeadingElement>;
}

export function ResultView({ fixture, mode, score, answers, timedOut, onRestart, headingRef }: ResultViewProps) {
  const ids = useId();
  const exam = mode === 'EXAM';
  const cutNote = `Nota de corte: ${fixture.profile.passingScorePercent}%${fixture.fictitious ? ' (fictícia)' : ''}.`;

  return (
    <section className={styles.panel} aria-labelledby={`${ids}-heading`}>
      <h2 id={`${ids}-heading`} ref={headingRef} tabIndex={-1} className={styles.h2}>
        Resultado
      </h2>
      {timedOut && <p className={styles.note}>O tempo acabou e o simulado foi enviado automaticamente.</p>}
      <p className={styles.summary}>{`Você acertou ${score.correct} de ${score.total} (${score.percent}%).`}</p>
      {exam && (
        <>
          <p className={score.passed ? styles.verdictPass : styles.verdictFail}>{score.passed ? 'Aprovado' : 'Não aprovado'}</p>
          <p className={styles.note}>{cutNote}</p>
        </>
      )}

      <table className={styles.table}>
        <caption>Resultado por domínio</caption>
        <thead>
          <tr>
            <th scope="col">Domínio</th>
            <th scope="col">Acertos</th>
            <th scope="col">Percentual</th>
          </tr>
        </thead>
        <tbody>
          {score.byDomain.map((domain) => (
            <tr key={domain.domainId}>
              <th scope="row">{domain.name}</th>
              <td>{`${domain.correct} de ${domain.total}`}</td>
              <td>{`${domain.percent}%`}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {exam && (
        <>
          <h3 className={styles.h3}>Revisão das questões</h3>
          <ol className={styles.review}>
            {fixture.questions.map((question, index) => {
              const marked = answers[question.id] ?? [];
              const right = question.alternatives.filter((alternative) => alternative.isCorrect).map((alternative) => alternative.letter);
              return (
                <li key={question.id} className={styles.reviewItem}>
                  <p className={styles.statement}>{`${index + 1}. ${question.statement}`}</p>
                  <p>{`Sua resposta: ${marked.length === 0 ? 'em branco' : marked.join(', ')} (${isAnswerCorrect(question, marked) ? 'certa' : 'errada'}).`}</p>
                  <p>{`Resposta correta: ${right.join(', ')}.`}</p>
                  <p>
                    <strong>Explicação:</strong> {question.explanation}
                  </p>
                </li>
              );
            })}
          </ol>
        </>
      )}

      <div className={styles.bar}>
        <button type="button" className={`${styles.primary} ${styles.bitcount}`} onClick={onRestart}>
          Refazer simulado
        </button>
      </div>
    </section>
  );
}
