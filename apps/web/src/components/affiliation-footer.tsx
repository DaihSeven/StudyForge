import styles from './affiliation-footer.module.css';

/** Texto da regra de produto (REGRAS_DO_PRODUTO, seção 6). É o texto da própria regra, por isso cita a AWS mesmo sem nenhum guia carregado. */
export const AFFILIATION_FOOTER_TEXT =
  'O StudyForge é uma plataforma independente e não é afiliado à AWS nem a outras certificadoras. Os nomes das certificações pertencem aos seus respectivos donos.';

/** Rodapé de todas as páginas (usado no layout raiz). Landmark `contentinfo`, no fim do conteúdo (não fixo na janela). */
export function AffiliationFooter() {
  return <footer className={styles.footer}>{AFFILIATION_FOOTER_TEXT}</footer>;
}
