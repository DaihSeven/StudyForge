import { redirect } from 'next/navigation';

/** A raiz não tem conteúdo próprio: a tela do simulado (Fatia 1) é a porta de entrada; a do mentor fica em /rascunhos/novo. */
export default function Index(): never {
  redirect('/simulado');
}
