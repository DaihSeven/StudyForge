import { useCallback, useEffect, useId, useState, type Ref } from 'react';
import type { CertificationSummary, ExamMode, StartGeneralExamRequest } from '@studyforge/shared/contracts';
import { certificationAffiliationText } from '../lib/affiliation-text';
import type { CertificationsClient } from '../lib/certifications-client';
import { ModePicker } from './mode-picker';
import styles from './simulado-screen.module.css';

interface ExamSetupProps {
  readonly client: CertificationsClient;
  readonly busy: boolean;
  readonly onStart: (request: StartGeneralExamRequest) => void;
  readonly headingRef: Ref<HTMLHeadingElement>;
}

type Loaded<T> = { readonly status: 'loading' } | { readonly status: 'error'; readonly message: string } | { readonly status: 'ready'; readonly data: T };

/**
 * Montagem do simulado geral: o aluno escolhe a certificação (das que têm guia), o tamanho (dos tamanhos do PERFIL dela, nunca fixos
 * aqui) e o modo. Nenhuma regra mora na tela: ela só lista o que a API devolve e manda a escolha; quem valida e sorteia é o servidor.
 */
export function ExamSetup({ client, busy, onStart, headingRef }: ExamSetupProps) {
  const ids = useId();
  const [certifications, setCertifications] = useState<Loaded<readonly CertificationSummary[]>>({ status: 'loading' });
  const [code, setCode] = useState<string | null>(null);
  const [sizes, setSizes] = useState<Loaded<readonly number[]>>({ status: 'loading' });
  const [size, setSize] = useState<number | null>(null);
  const [mode, setMode] = useState<ExamMode>('STUDY');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setCertifications({ status: 'loading' });
    void client.list().then((response) => {
      if (!active) {
        return;
      }
      if (response.ok) {
        setCertifications({ status: 'ready', data: response.data });
        setCode(response.data[0]?.code ?? null);
      } else {
        setCertifications({ status: 'error', message: response.message });
      }
    });
    return () => {
      active = false;
    };
  }, [client, attempt]);

  useEffect(() => {
    if (code === null) {
      return undefined;
    }
    let active = true;
    setSizes({ status: 'loading' });
    setSize(null);
    void client.profile(code).then((response) => {
      if (!active) {
        return;
      }
      if (response.ok) {
        setSizes({ status: 'ready', data: response.data.examSizes });
        setSize(response.data.examSizes[0] ?? null);
      } else {
        setSizes({ status: 'error', message: response.message });
      }
    });
    return () => {
      active = false;
    };
  }, [client, code]);

  const retry = useCallback(() => setAttempt((current) => current + 1), []);
  const chosen = certifications.status === 'ready' ? certifications.data.find((certification) => certification.code === code) : undefined;
  const canStart = !busy && code !== null && size !== null;

  return (
    <section className={styles.panel} aria-labelledby={`${ids}-heading`}>
      <h2 id={`${ids}-heading`} ref={headingRef} tabIndex={-1} className={styles.h2}>
        Monte o simulado
      </h2>

      {certifications.status === 'loading' && <p role="status">Carregando as certificações...</p>}

      {certifications.status === 'error' && (
        <div>
          <p role="alert" className={styles.error}>
            {certifications.message}
          </p>
          <button type="button" className={styles.secondary} onClick={retry}>
            Tentar de novo
          </button>
        </div>
      )}

      {certifications.status === 'ready' && certifications.data.length === 0 && (
        <p className={styles.note}>Nenhuma certificação está disponível ainda. Quando o admin cadastrar o guia de uma prova, ela aparece aqui.</p>
      )}

      {certifications.status === 'ready' && certifications.data.length > 0 && (
        <>
          <fieldset className={styles.fieldset}>
            <legend className={styles.legend}>Certificação</legend>
            <div className={styles.options}>
              {certifications.data.map((certification) => (
                <div key={certification.code} className={styles.option}>
                  <label className={styles.optionLabel}>
                    <input type="radio" name={`${ids}-certification`} value={certification.code} checked={code === certification.code} onChange={() => setCode(certification.code)} />
                    {`${certification.name} (${certification.code})`}
                  </label>
                </div>
              ))}
            </div>
          </fieldset>

          <fieldset className={styles.fieldset}>
            <legend className={styles.legend}>Tamanho do simulado</legend>
            {sizes.status === 'loading' && <p role="status">Carregando os tamanhos...</p>}
            {sizes.status === 'error' && (
              <p role="alert" className={styles.error}>
                {sizes.message}
              </p>
            )}
            {sizes.status === 'ready' && (
              <div className={styles.options}>
                {sizes.data.map((option) => (
                  <div key={option} className={styles.option}>
                    <label className={styles.optionLabel}>
                      <input type="radio" name={`${ids}-size`} value={option} checked={size === option} onChange={() => setSize(option)} />
                      {`${option} questões`}
                    </label>
                  </div>
                ))}
              </div>
            )}
          </fieldset>

          <ModePicker mode={mode} onModeChange={setMode} />

          {chosen && <p className={styles.note}>{certificationAffiliationText(chosen.provider, chosen.name)}</p>}

          <div className={styles.bar}>
            <button type="button" className={`${styles.primary} ${styles.bitcount}`} disabled={!canStart} onClick={() => canStart && onStart({ certificationCode: code, size, mode })}>
              Iniciar simulado
            </button>
          </div>
        </>
      )}
    </section>
  );
}
