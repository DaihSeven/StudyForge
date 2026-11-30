import { AppHeader } from '../../components/app-header';
import { SimuladoScreen } from '../../components/simulado-screen';

export const metadata = { title: 'Simulado — StudyForge' };

/** Simulado: a tentativa vive na API (contexto quiz); o exame servido é FICTÍCIO até o banco geral (Fatia 4). */
export default function SimuladoPage() {
  return (
    <>
      <AppHeader current="simulado" />
      <main>
        <SimuladoScreen />
      </main>
    </>
  );
}
