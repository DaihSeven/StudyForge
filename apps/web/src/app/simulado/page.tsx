import { AppHeader } from '../../components/app-header';
import { SimuladoScreen } from '../../components/simulado-screen';

export const metadata = { title: 'Simulado — StudyForge' };

/** Simulado geral: a tentativa vive na API (contexto quiz), que sorteia as questões do banco geral pelo perfil da certificação escolhida. */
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
