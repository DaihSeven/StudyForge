import { useId, type Ref } from 'react';
import type { ExamAttemptResult, ExamQuestionView } from '@studyforge/shared/contracts';
import styles from './simulado-screen.module.css';

interface ResultViewProps {
  readonly result: ExamAttemptResult;
  readonly questions: readonly ExamQuestionView[];
  readonly onRestart: () => void;
  readonly headingRef: Ref<HTMLHeadingElement>;
}

/**
 * "Nota de corte: 70%." e, quando o guia traz a pontuação oficial, "(baseada na pontuação oficial de <provedor>: 700 de 1.000)".
 * Tudo vem do servidor (percentual, texto da pontuação e nome do provedor); a tela só monta a frase.
 */
export function passingScoreText(result: Pick<ExamAttemptResult, 'passingScorePercent' | 'officialPassingScore' | 'certificationProvider'>): string {
  const base = `Nota de corte: ${result.passingScorePercent}%`;
  if (result.officialPassingScore === null) {
    return `${base}.`;
  }
  const origin = result.certificationProvider === null ? 'pontuação oficial' : `pontuação oficial de ${result.certificationProvider}`;
  return `${base} (baseada na ${origin}: ${result.officialPassingScore}).`;
}

/** Mostra o resultado que o servidor calculou. Não pontua nada: acertos, percentual, aprovação, nota de corte e revisão vêm prontos. */
export function ResultView({ result, questions, onRestart, headingRef }: ResultViewProps) {
  const ids = useId();
  const timedOut = result.finishedBy === 'TIMEOUT';

  return (
    <section className={styles.panel} aria-labelledby={`${ids}-heading`}>
      <h2 id={`${ids}-heading`} ref={headingRef} tabIndex={-1} className={styles.h2}>
        Resultado
      </h2>
      {timedOut && <p className={styles.note}>O tempo acabou e o simulado foi enviado automaticamente.</p>}
      <p className={styles.summary}>{`Você acertou ${result.correct} de ${result.total} (${result.percent}%).`}</p>
      {result.passed !== null && <p className={result.passed ? styles.verdictPass : styles.verdictFail}>{result.passed ? 'Aprovado' : 'Não aprovado'}</p>}
      {result.passed !== null && result.passingScorePercent !== null && <p className={styles.note}>{passingScoreText(result)}</p>}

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
          {result.byDomain.map((domain) => (
            <tr key={domain.domainId}>
              <th scope="row">{domain.name}</th>
              <td>{`${domain.correct} de ${domain.total}`}</td>
              <td>{`${domain.percent}%`}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {result.review && (
        <>
          <h3 className={styles.h3}>Revisão das questões</h3>
          <ol className={styles.review}>
            {result.review.map((item, index) => (
              <li key={item.questionId} className={styles.reviewItem}>
                <p className={styles.statement}>{`${index + 1}. ${questions.find((question) => question.id === item.questionId)?.statement ?? ''}`}</p>
                <p>{`Sua resposta: ${item.selectedLetters.length === 0 ? 'em branco' : item.selectedLetters.join(', ')} (${item.isCorrect ? 'certa' : 'errada'}).`}</p>
                <p>{`Resposta correta: ${item.correctLetters.join(', ')}.`}</p>
                <p>
                  <strong>Explicação:</strong> {item.explanation}
                </p>
              </li>
            ))}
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
