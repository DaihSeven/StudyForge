import React from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { SimuladoScreen } from '../src/components/simulado-screen';
import { altText, createFakeExamApi, DOMAIN_NAMES, explanationOf, FAKE_QUESTIONS, type FakeExamApi } from './helpers/fake-exam-api';

/** Controle (radio ou checkbox) da alternativa cujo texto é `text`. */
const control = (text: string) =>
  [...screen.queryAllByRole('radio'), ...screen.queryAllByRole('checkbox')].find((el) => (el.closest('label')?.textContent ?? '').includes(text)) as HTMLInputElement;
const alt = (questionId: string, letter: string) => control(altText(questionId, letter));
const button = (name: string | RegExp) => screen.getByRole('button', { name }) as HTMLButtonElement;
const act2 = (fn: () => void) => act(async () => fn());
const click = (element: HTMLElement) => act2(() => fireEvent.click(element));
const press = (name: string | RegExp) => click(button(name));
const mark = async (questionId: string, ...letters: string[]) => {
  for (const letter of letters) {
    await click(alt(questionId, letter));
  }
};

let api: FakeExamApi;
beforeEach(() => {
  api = createFakeExamApi({ durationMinutes: 10 });
});
afterEach(() => {
  jest.useRealTimers();
});

async function renderScreen(props: { tickMs?: number } = {}) {
  render(<SimuladoScreen fetchImpl={api.fetch} {...props} />);
}
async function start(mode: 'Modo estudo' | 'Modo prova', props: { tickMs?: number } = {}) {
  await renderScreen(props);
  await click(screen.getByRole('radio', { name: mode }));
  await press('Iniciar simulado');
}
/** Estudo: responde certo (gabarito da fake) e avança, da questão `from` até `to` (exclusive). */
async function studyThrough(to: number) {
  for (let i = 0; i < to; i += 1) {
    const q = FAKE_QUESTIONS[i];
    await mark(q.id, ...q.correct);
    await press('Confirmar resposta');
    await press(i === FAKE_QUESTIONS.length - 1 ? 'Ver resultado' : 'Próxima questão');
  }
}

describe('SimuladoScreen — escolha do modo', () => {
  it('shows the title, the mode group with study selected, and the fictitious notice', async () => {
    await renderScreen();
    expect(screen.getByRole('heading', { level: 1, name: 'Simulado' })).toBeTruthy();
    expect(screen.getByRole('heading', { level: 2, name: 'Escolha o modo' })).toBeTruthy();
    expect(screen.getByRole('note').textContent).toContain('FICTÍCIO');
    const group = screen.getByRole('group', { name: 'Modo do simulado' });
    const radios = within(group).getAllByRole('radio') as HTMLInputElement[];
    expect(radios.map((r) => r.labels?.[0].textContent)).toEqual(['Modo estudo', 'Modo prova']);
    expect(radios[0].checked).toBe(true);
  });

  it('describes each mode through aria-describedby, the exam one mentioning the automatic send', async () => {
    await renderScreen();
    const describe = (name: string) => document.getElementById(screen.getByRole('radio', { name }).getAttribute('aria-describedby') as string)?.textContent;
    expect(describe('Modo estudo')).toContain('sem limite de tempo');
    expect(describe('Modo prova')).toContain('envio automático');
  });

  it('does not call the API before the student starts', async () => {
    await renderScreen();
    expect(api.calls).toHaveLength(0);
  });

  it('starts the attempt by POSTing the chosen mode and shows the first question', async () => {
    await start('Modo prova');
    expect(api.calls[0]).toMatchObject({ method: 'POST', path: '/', body: { mode: 'EXAM' } });
    expect(await screen.findByRole('heading', { level: 2, name: 'Questão 1 de 4' })).toBeTruthy();
  });

  it('shows an alert and stays on the mode choice when the API is unreachable, and lets the student try again', async () => {
    api.networkDownNext();
    await start('Modo estudo');
    expect(screen.getByRole('alert').textContent).toContain('Não foi possível falar com o servidor');
    expect(screen.getByRole('heading', { level: 2, name: 'Escolha o modo' })).toBeTruthy();
    await press('Iniciar simulado');
    expect(await screen.findByRole('heading', { level: 2, name: 'Questão 1 de 4' })).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('shows the message of the API when it answers with an error (e.g. 503 without the demo student)', async () => {
    api.failNext(503, { code: 'DEMO_STUDENT_NOT_CONFIGURED', message: 'Set DEMO_STUDENT_ID on the API server.' });
    await start('Modo estudo');
    expect(screen.getByRole('alert').textContent).toContain('Set DEMO_STUDENT_ID on the API server.');
  });
});

describe('SimuladoScreen — questão', () => {
  it('shows the progress, the domain, the certification and the alternatives in the original order', async () => {
    await start('Modo estudo');
    expect(screen.getByRole('heading', { level: 2, name: 'Questão 1 de 4' })).toBeTruthy();
    expect(screen.getByText(`Domínio: ${DOMAIN_NAMES.D1}`)).toBeTruthy();
    expect(screen.getByText(/EXEMPLO-FD/)).toBeTruthy();
    const group = screen.getByRole('group', { name: FAKE_QUESTIONS[0].statement });
    const labels = within(group).getAllByRole('radio').map((r) => (r as HTMLInputElement).labels?.[0].textContent);
    expect(labels).toEqual(['A', 'B', 'C', 'D'].map((letter) => `${letter}${altText('q1', letter)}`));
  });

  it('uses radios for a 1-correct question with the hint "Marque 1 alternativa" linked by aria-describedby', async () => {
    await start('Modo estudo');
    const group = screen.getByRole('group', { name: FAKE_QUESTIONS[0].statement });
    expect(within(group).queryAllByRole('checkbox')).toHaveLength(0);
    expect(document.getElementById(group.getAttribute('aria-describedby') as string)?.textContent).toBe('Marque 1 alternativa');
  });

  it('uses checkboxes for a 2-correct question and disables the others once two are marked, until one is unmarked', async () => {
    await start('Modo prova');
    await press('Questão 2, em branco');
    const group = screen.getByRole('group', { name: FAKE_QUESTIONS[1].statement });
    const boxes = () => within(group).getAllByRole('checkbox') as HTMLInputElement[];
    expect(boxes()).toHaveLength(5);
    await click(boxes()[0]);
    await click(boxes()[1]);
    expect(boxes().map((b) => b.disabled)).toEqual([false, false, true, true, true]);
    expect(document.getElementById(group.getAttribute('aria-describedby') as string)?.textContent).toBe('Marque 2 alternativas');
    await click(boxes()[0]);
    expect(boxes().map((b) => b.disabled)).toEqual([false, false, false, false, false]);
  });

  it('sends each mark to the API and shows what the server says is marked', async () => {
    await start('Modo prova');
    await mark('q1', 'B', 'C');
    const puts = api.calls.filter((c) => c.method === 'PUT');
    expect(puts.map((c) => c.body)).toEqual([{ questionId: 'q1', letter: 'B' }, { questionId: 'q1', letter: 'C' }]);
    expect(alt('q1', 'C').checked).toBe(true);
    expect(alt('q1', 'B').checked).toBe(false);
  });

  it('shows an alert and keeps the previous marks when the API fails on a mark', async () => {
    await start('Modo prova');
    await mark('q1', 'A');
    api.failNext(503, { code: 'API_UNAVAILABLE', message: 'Servidor fora do ar.' });
    await click(alt('q1', 'B'));
    expect(screen.getByRole('alert').textContent).toContain('Servidor fora do ar.');
    expect(alt('q1', 'A').checked).toBe(true);
  });

  it('moves the focus to the question heading when the question changes', async () => {
    await start('Modo estudo');
    expect(document.activeElement).toBe(screen.getByRole('heading', { level: 2, name: 'Questão 1 de 4' }));
  });
});

describe('SimuladoScreen — modo estudo', () => {
  it('has no timer and keeps "Confirmar resposta" disabled until the answer is complete', async () => {
    await start('Modo estudo');
    expect(screen.queryByRole('timer')).toBeNull();
    expect(button('Confirmar resposta').disabled).toBe(true);
    await mark('q1', 'A');
    expect(button('Confirmar resposta').disabled).toBe(false);
  });

  it('shows no answer key nor explanation before confirming: nothing from the server carries it', async () => {
    const { container } = render(<SimuladoScreen fetchImpl={api.fetch} />);
    await click(screen.getByRole('radio', { name: 'Modo estudo' }));
    await press('Iniciar simulado');
    await mark('q1', 'A');
    expect(container.textContent).not.toContain('EXPLICACAO');
    expect(container.textContent).not.toContain('Resposta correta');
    expect(container.querySelectorAll('.alternativeRight, [class*="alternativeRight"]')).toHaveLength(0);
  });

  it('after confirming shows "Correta.", the correct letters and the explanation from the server, and locks the alternatives', async () => {
    await start('Modo estudo');
    await mark('q1', 'A');
    await press('Confirmar resposta');
    expect(api.calls.at(-1)).toMatchObject({ method: 'POST', path: '/attempt-fake-1/confirmations', body: { questionId: 'q1' } });
    expect(screen.getByText('Correta.')).toBeTruthy();
    expect(screen.getByText('Resposta correta: A.')).toBeTruthy();
    expect(screen.getByText(new RegExp(explanationOf('q1')))).toBeTruthy();
    expect(alt('q1', 'A').disabled).toBe(true);
    expect(within(alt('q1', 'A').closest('label') as HTMLElement).getByText('correta')).toBeTruthy();
    expect(within(alt('q1', 'A').closest('label') as HTMLElement).getByText('sua resposta')).toBeTruthy();
  });

  it('says "Incorreta." and shows the correct alternative when the answer is wrong', async () => {
    await start('Modo estudo');
    await mark('q1', 'B');
    await press('Confirmar resposta');
    expect(screen.getByText('Incorreta.')).toBeTruthy();
    expect(within(alt('q1', 'A').closest('label') as HTMLElement).getByText('correta')).toBeTruthy();
  });

  it('goes to the next question and, on the last one, offers "Ver resultado"', async () => {
    await start('Modo estudo');
    await studyThrough(3);
    expect(screen.getByRole('heading', { level: 2, name: 'Questão 4 de 4' })).toBeTruthy();
    await mark('q4', 'A', 'B');
    await press('Confirmar resposta');
    expect(button('Ver resultado')).toBeTruthy();
  });

  it('keeps the focus on the same button when it turns from "Confirmar resposta" into "Próxima questão"', async () => {
    await start('Modo estudo');
    await mark('q1', 'A');
    button('Confirmar resposta').focus();
    await press('Confirmar resposta');
    expect(document.activeElement).toBe(button('Próxima questão'));
  });
});

describe('SimuladoScreen — modo prova', () => {
  it('shows the timer from the server deadline, ticking down without a polite announcement every second', async () => {
    jest.useFakeTimers();
    const { container } = render(<SimuladoScreen fetchImpl={api.fetch} tickMs={1000} />);
    await click(screen.getByRole('radio', { name: 'Modo prova' }));
    await press('Iniciar simulado');
    expect(screen.getByRole('timer').textContent).toBe('10:00');
    await act(async () => {
      jest.advanceTimersByTime(5000);
    });
    expect(screen.getByRole('timer').textContent).toBe('09:55');
    expect(container.querySelector('[aria-live="polite"]')?.textContent).toBe('');
  });

  it('announces 5 minutes and 1 minute left in a polite region', async () => {
    jest.useFakeTimers();
    const { container } = render(<SimuladoScreen fetchImpl={api.fetch} tickMs={1000} />);
    await click(screen.getByRole('radio', { name: 'Modo prova' }));
    await press('Iniciar simulado');
    await act(async () => {
      jest.advanceTimersByTime(301_000);
    });
    expect(container.querySelector('[aria-live="polite"]')?.textContent).toBe('Faltam 5 minutos.');
    await act(async () => {
      jest.advanceTimersByTime(240_000);
    });
    expect(container.querySelector('[aria-live="polite"]')?.textContent).toBe('Falta 1 minuto.');
  });

  it('gives no feedback and no confirm button, and lets the student change the answer', async () => {
    const { container } = render(<SimuladoScreen fetchImpl={api.fetch} />);
    await click(screen.getByRole('radio', { name: 'Modo prova' }));
    await press('Iniciar simulado');
    expect(screen.queryByRole('button', { name: 'Confirmar resposta' })).toBeNull();
    await mark('q1', 'A');
    await mark('q1', 'B');
    expect(alt('q1', 'B').checked).toBe(true);
    expect(container.textContent).not.toContain('EXPLICACAO');
  });

  it('has a navigator that says answered or blank and moves between questions without calling the API', async () => {
    await start('Modo prova');
    await mark('q1', 'A');
    const callsBefore = api.calls.length;
    expect(screen.getByRole('button', { name: 'Questão 1, respondida' }).getAttribute('aria-current')).toBe('true');
    await press('Questão 3, em branco');
    expect(screen.getByRole('heading', { level: 2, name: 'Questão 3 de 4' })).toBeTruthy();
    await press('Questão anterior');
    expect(screen.getByRole('heading', { level: 2, name: 'Questão 2 de 4' })).toBeTruthy();
    await press('Próxima questão');
    expect(screen.getByRole('heading', { level: 2, name: 'Questão 3 de 4' })).toBeTruthy();
    expect(api.calls).toHaveLength(callsBefore);
  });

  it('asks for confirmation before sending, counting the blank questions in the plural and in the singular, and can go back', async () => {
    await start('Modo prova');
    await mark('q1', 'A');
    await press('Finalizar simulado');
    expect(screen.getByText(/Você deixou 3 questões em branco\. Elas contam como erradas\./)).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole('heading', { level: 3, name: 'Enviar o simulado?' }));
    await press('Voltar às questões');
    expect(screen.getByRole('heading', { level: 2, name: /Questão 1 de 4/ })).toBeTruthy();
    await press('Questão 2, em branco');
    await mark('q2', 'B', 'D');
    await press('Questão 3, em branco');
    await mark('q3', 'C');
    await press('Finalizar simulado');
    expect(screen.getByText(/Você deixou 1 questão em branco\. Ela conta como errada\./)).toBeTruthy();
  });

  it('asks the API to finish when the time runs out, and says that it was sent automatically', async () => {
    jest.useFakeTimers();
    render(<SimuladoScreen fetchImpl={api.fetch} tickMs={1000} />);
    await click(screen.getByRole('radio', { name: 'Modo prova' }));
    await press('Iniciar simulado');
    api.now += 10 * 60_000;
    await act(async () => {
      jest.advanceTimersByTime(10 * 60_000);
    });
    expect(api.calls.some((c) => c.path.endsWith('/finish'))).toBe(true);
    expect(await screen.findByRole('heading', { level: 2, name: 'Resultado' })).toBeTruthy();
    expect(screen.getByText('O tempo acabou e o simulado foi enviado automaticamente.')).toBeTruthy();
  });
});

describe('SimuladoScreen — resultado', () => {
  it('shows the official passing score of the guide and the provider next to the passing score in percent (everything from the server)', async () => {
    api = createFakeExamApi({ durationMinutes: 10, passingScorePercent: 70, officialPassingScore: '700 de 1.000', provider: 'Nuvem Fictícia' });
    await start('Modo prova');
    await press('Finalizar simulado');
    await press('Confirmar envio');
    expect(await screen.findByText('Não aprovado')).toBeTruthy();
    expect(screen.getByText('Nota de corte: 70% (baseada na pontuação oficial de Nuvem Fictícia: 700 de 1.000).')).toBeTruthy();
  });

  it('takes the provider name from the server, nothing fixed in the screen (another provider, another text)', async () => {
    api = createFakeExamApi({ durationMinutes: 10, passingScorePercent: 65, officialPassingScore: '650 de 1.000', provider: 'Outra Marca' });
    await start('Modo prova');
    await press('Finalizar simulado');
    await press('Confirmar envio');
    expect(await screen.findByText('Nota de corte: 65% (baseada na pontuação oficial de Outra Marca: 650 de 1.000).')).toBeTruthy();
  });

  it('shows only the percentage when the guide has no official passing score', async () => {
    await start('Modo prova');
    await press('Finalizar simulado');
    await press('Confirmar envio');
    expect(await screen.findByText('Nota de corte: 50%.')).toBeTruthy();
    expect(screen.queryByText(/pontuação oficial/)).toBeNull();
  });

  it('shows no passing score at all in study mode, even when the guide has an official score', async () => {
    api = createFakeExamApi({ durationMinutes: 10, officialPassingScore: '700 de 1.000' });
    await start('Modo estudo');
    await studyThrough(4);
    expect(await screen.findByRole('heading', { level: 2, name: 'Resultado' })).toBeTruthy();
    expect(screen.queryByText(/Nota de corte/)).toBeNull();
    expect(screen.queryByText(/pontuação oficial/)).toBeNull();
  });

  it('shows the passing score that the SERVER sent, not a fixed one (85% here), next to the verdict', async () => {
    api = createFakeExamApi({ durationMinutes: 10, passingScorePercent: 85 });
    await start('Modo prova');
    await press('Finalizar simulado');
    await press('Confirmar envio');
    expect(await screen.findByText('Não aprovado')).toBeTruthy();
    expect(screen.getByText('Nota de corte: 85%.')).toBeTruthy();
  });

  it('shows the passing score also when the exam is sent automatically by timeout', async () => {
    jest.useFakeTimers();
    render(<SimuladoScreen fetchImpl={api.fetch} tickMs={1000} />);
    await click(screen.getByRole('radio', { name: 'Modo prova' }));
    await press('Iniciar simulado');
    api.now += 10 * 60_000;
    await act(async () => {
      jest.advanceTimersByTime(10 * 60_000);
    });
    expect(await screen.findByText('Nota de corte: 50%.')).toBeTruthy();
  });

  it('in study mode shows hits, percentage and the table by domain, with no pass/fail and no review list', async () => {
    await start('Modo estudo');
    await studyThrough(4);
    expect(await screen.findByRole('heading', { level: 2, name: 'Resultado' })).toBeTruthy();
    expect(screen.getByText('Você acertou 4 de 4 (100%).')).toBeTruthy();
    expect(screen.queryByText(/Aprovado|Não aprovado/)).toBeNull();
    expect(screen.queryByText(/Nota de corte/)).toBeNull();
    expect(screen.queryByRole('heading', { level: 3, name: 'Revisão das questões' })).toBeNull();
    const table = screen.getByRole('table', { name: 'Resultado por domínio' });
    expect(within(table).getByRole('rowheader', { name: DOMAIN_NAMES.D1 })).toBeTruthy();
    expect(within(table).getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Domínio', 'Acertos', 'Percentual']);
    expect(within(table).getAllByText('2 de 2')).toHaveLength(2);
  });

  it('in exam mode shows approved, the review with every explanation and the correct letters', async () => {
    await start('Modo prova');
    await mark('q1', 'A');
    await press('Questão 2, em branco');
    await mark('q2', 'B', 'D');
    await press('Questão 3, em branco');
    await mark('q3', 'C');
    await press('Finalizar simulado');
    await press('Confirmar envio');
    expect(await screen.findByText('Aprovado')).toBeTruthy();
    expect(screen.getByText('Nota de corte: 50%.')).toBeTruthy();
    expect(screen.getByText('Você acertou 3 de 4 (75%).')).toBeTruthy();
    expect(screen.getByRole('heading', { level: 3, name: 'Revisão das questões' })).toBeTruthy();
    for (const q of FAKE_QUESTIONS) {
      expect(screen.getByText(new RegExp(explanationOf(q.id)))).toBeTruthy();
    }
    expect(screen.getByText('Sua resposta: B, D (certa).')).toBeTruthy();
    expect(screen.getByText('Sua resposta: em branco (errada).')).toBeTruthy();
  });

  it('in exam mode shows not approved with every question blank', async () => {
    await start('Modo prova');
    await press('Finalizar simulado');
    await press('Confirmar envio');
    expect(await screen.findByText('Não aprovado')).toBeTruthy();
    expect(screen.getByText('Nota de corte: 50%.')).toBeTruthy();
    expect(screen.getByText('Você acertou 0 de 4 (0%).')).toBeTruthy();
  });

  it('moves the focus to the result heading, and "Refazer simulado" goes back to the mode choice with a new attempt', async () => {
    await start('Modo prova');
    await press('Finalizar simulado');
    await press('Confirmar envio');
    const heading = await screen.findByRole('heading', { level: 2, name: 'Resultado' });
    expect(document.activeElement).toBe(heading);
    await press('Refazer simulado');
    expect(screen.getByRole('heading', { level: 2, name: 'Escolha o modo' })).toBeTruthy();
    await press('Iniciar simulado');
    expect(api.calls.filter((c) => c.method === 'POST' && c.path === '/')).toHaveLength(2);
  });

  it('shows an alert when finishing fails and keeps the student on the questions', async () => {
    await start('Modo prova');
    await press('Finalizar simulado');
    api.failNext(503, { code: 'API_UNAVAILABLE', message: 'Servidor fora do ar.' });
    await press('Confirmar envio');
    expect(screen.getByRole('alert').textContent).toContain('Servidor fora do ar.');
    expect(screen.queryByRole('heading', { level: 2, name: 'Resultado' })).toBeNull();
  });
});
