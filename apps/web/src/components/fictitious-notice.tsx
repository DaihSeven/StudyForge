import styles from './simulado-screen.module.css';

export function FictitiousNotice({ notice }: { readonly notice: string }) {
  return (
    <p role="note" className={styles.notice}>
      {notice}
    </p>
  );
}
