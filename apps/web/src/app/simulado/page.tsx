import { AppHeader } from '../../components/app-header';
import { SimuladoScreen } from '../../components/simulado-screen';

export const metadata = { title: 'Simulado — StudyForge' };

/** TEMPORÁRIO (Fatia 1): simulado com fixture FICTÍCIO de 25 questões, sem API e sem persistência. */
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
