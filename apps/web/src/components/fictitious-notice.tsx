import styles from './simulado-screen.module.css';

/** TEMPORÁRIO até o banco geral real (Fatia 4): o exame servido pela API é fictício. */
export const FICTITIOUS_NOTICE =
  'FICTÍCIO: certificação, domínios, pesos, tempo e nota de corte são inventados. Não valem para nenhuma prova real.';

export function FictitiousNotice() {
  return (
    <p role="note" className={styles.notice}>
      {FICTITIOUS_NOTICE}
    </p>
  );
}
