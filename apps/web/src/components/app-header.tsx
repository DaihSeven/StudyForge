import Link from 'next/link';
import styles from './app-header.module.css';

const SOON = '(ainda não disponível)';

export type AppHeaderPage = 'rascunhos' | 'simulado';

const LINKS: { page: AppHeaderPage; label: string; href: string }[] = [
  { page: 'rascunhos', label: 'Rascunhos', href: '/rascunhos/novo' },
  { page: 'simulado', label: 'Simulados', href: '/simulado' },
];

export function AppHeader({ current }: { readonly current?: AppHeaderPage }) {
  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        <div className={styles.logo}>
          <span>STUDYFORGE</span>
          <span className={styles.arrows} aria-hidden="true">
            &gt;&gt;&gt;&gt;
          </span>
        </div>
        <nav aria-label="Principal">
          <ul className={styles.nav}>
            {LINKS.map((link) => (
              <li key={link.page}>
                <Link
                  href={link.href}
                  aria-current={current === link.page ? 'page' : undefined}
                  className={`${styles.item} ${current === link.page ? styles.active : ''}`}
                >
                  {link.label}
                </Link>
              </li>
            ))}
            <li>
              <span aria-disabled="true" className={`${styles.item} ${styles.soon}`}>
                <span>Resultados</span>
                <span className="sr-only"> {SOON}</span>
              </span>
            </li>
          </ul>
        </nav>
        <div className={styles.mentor}>
          <span>[NOME DO MENTOR]</span>
          <span className={styles.chip}>MENTOR</span>
        </div>
      </div>
    </header>
  );
}
