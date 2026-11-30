import React from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { SimuladoScreen } from '../src/components/simulado-screen';
import { simuladoFixture as fixture } from '../src/lib/simulado-fixture';
import type { SimuladoQuestion } from '../src/lib/simulado-types';

const questionAt = (index: number) => fixture.questions[index];
const multiple = fixture.questions.find((q) => q.selectCount === 2) as SimuladoQuestion;
const multipleIndex = fixture.questions.indexOf(multiple);
const correct = (q: SimuladoQuestion) => q.alternatives.filter((a) => a.isCorrect);
const wrong = (q: SimuladoQuestion) => q.alternatives.filter((a) => !a.isCorrect);

/** Controle (radio ou checkbox) da alternativa cujo texto contém `text`. */
const control = (text: string) =>
  [...screen.queryAllByRole('radio'), ...screen.queryAllByRole('checkbox')].find((el) => (el.closest('label')?.textContent ?? '').includes(text)) as HTMLElement;
const click = (text: string) => fireEvent.click(control(text));
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const press = (name: string | RegExp) => fireEvent.click(button(name));

function startStudy() {
  render(<SimuladoScreen />);
  fireEvent.click(screen.getByRole('radio', { name: /Modo estudo/ }));
  press('Iniciar simulado');
}
function startExam(props = {}) {
  render(<SimuladoScreen {...props} />);
  fireEvent.click(screen.getByRole('radio', { name: /Modo prova/ }));
  press('Iniciar simulado');
}
const answerCorrectly = (q: SimuladoQuestion) => correct(q).forEach((a) => click(a.text));
/** Estudo: responde certo e avança nas questões de `from` (inclusive) a `to` (exclusive), 0-based. */
function studyRange(from: number, to: number) {
  for (let i = from; i < to; i += 1) {
    answerCorrectly(questionAt(i));
    press('Confirmar resposta');
    press(i === fixture.questions.length - 1 ? 'Ver resultado' : 'Próxima questão');
  }
}
const live = (container: HTMLElement) => container.querySelectorAll('[aria-live="polite"]');

describe('SimuladoScreen — escolha do modo', () => {
  it('shows the title, the certification, the question count and the fictitious notice', () => {
    render(<SimuladoScreen />);
    expect(screen.getByRole('heading', { level: 1, name: 'Simulado' })).toBeTruthy();
    expect(screen.getByRole('heading', { level: 2, name: 'Escolha o modo' })).toBeTruthy();
    expect(screen.getByRole('note').textContent).toContain('FICTÍCIO');
    expect(screen.getByText(/EXEMPLO-FD/)).toBeTruthy();
    expect(screen.getByText(/25 questões/)).toBeTruthy();
  });

  it('offers study and exam as radios in a named group, with the study mode selected by default', () => {
    render(<SimuladoScreen />);
    const group = screen.getByRole('group', { name: 'Modo do simulado' });
    const radios = within(group).getAllByRole('radio');
    expect(radios.map((r) => (r as HTMLInputElement).labels?.[0].textContent)).toEqual(['Modo estudo', 'Modo prova']);
    expect((radios[0] as HTMLInputElement).checked).toBe(true);
  });

  it('describes each mode through aria-describedby, the exam one with the profile time', () => {
    render(<SimuladoScreen />);
    const study = screen.getByRole('radio', { name: 'Modo estudo' });
    const exam = screen.getByRole('radio', { name: 'Modo prova' });
    expect(study.getAttribute('aria-describedby')).toBeTruthy();
    const studyText = document.getElementById(study.getAttribute('aria-describedby') as string)?.textContent;
    const examText = document.getElementById(exam.getAttribute('aria-describedby') as string)?.textContent;
    expect(studyText).toContain('sem limite de tempo');
    expect(examText).toContain('30 minutos');
    expect(examText).toContain('envio automático');
  });
});

describe('SimuladoScreen — questão', () => {
  it('shows the progress, the domain and the statement as the name of the group, with the alternatives in the original order', () => {
    startStudy();
    expect(screen.getByRole('heading', { level: 2, name: 'Questão 1 de 25' })).toBeTruthy();
    expect(screen.getByText(/Conceitos e hábitos digitais/)).toBeTruthy();
    const group = screen.getByRole('group', { name: questionAt(0).statement });
    const labels = within(group).getAllByRole('radio').map((r) => (r as HTMLInputElement).labels?.[0].textContent);
    expect(labels).toEqual(questionAt(0).alternatives.map((a) => `${a.letter}${a.text}`));
  });

  it('uses radios for a 1-correct question, with the hint "Marque 1 alternativa" linked by aria-describedby', () => {
    startStudy();
    const group = screen.getByRole('group', { name: questionAt(0).statement });
    expect(within(group).queryAllByRole('checkbox')).toHaveLength(0);
    const hint = document.getElementById(group.getAttribute('aria-describedby') as string);
    expect(hint?.textContent).toBe('Marque 1 alternativa');
  });

  it('uses checkboxes for a 2-correct question and disables the other boxes once two are marked, until one is unmarked', () => {
    startExam();
    press(`Questão ${multipleIndex + 1}, em branco`);
    const group = screen.getByRole('group', { name: multiple.statement });
    const boxes = within(group).getAllByRole('checkbox') as HTMLInputElement[];
    expect(boxes).toHaveLength(5);
    expect(within(group).queryAllByRole('radio')).toHaveLength(0);

    fireEvent.click(boxes[0]);
    fireEvent.click(boxes[1]);
    expect(boxes.map((b) => b.disabled)).toEqual([false, false, true, true, true]);
    fireEvent.click(boxes[0]);
    expect(boxes.map((b) => b.disabled)).toEqual([false, false, false, false, false]);
    fireEvent.click(boxes[3]);
    expect(boxes.map((b) => b.checked)).toEqual([false, true, false, true, false]);
  });

  it('keeps the hint "Marque 2 alternativas" linked by aria-describedby while the boxes are disabled', () => {
    startExam();
    press(`Questão ${multipleIndex + 1}, em branco`);
    const group = screen.getByRole('group', { name: multiple.statement });
    const boxes = within(group).getAllByRole('checkbox');
    fireEvent.click(boxes[0]);
    fireEvent.click(boxes[1]);
    const hint = document.getElementById(group.getAttribute('aria-describedby') as string);
    expect(hint?.textContent).toBe('Marque 2 alternativas');
    expect((boxes[2] as HTMLInputElement).disabled).toBe(true);
    expect(boxes[2].closest('fieldset')?.getAttribute('aria-describedby')).toBe(group.getAttribute('aria-describedby'));
  });

  it('moves the focus to the question heading when the question changes', () => {
    startStudy();
    expect(document.activeElement).toBe(screen.getByRole('heading', { level: 2, name: 'Questão 1 de 25' }));
  });
});

describe('SimuladoScreen — modo estudo', () => {
  it('has no timer and keeps "Confirmar resposta" disabled until the answer is complete', () => {
    startStudy();
    expect(screen.queryByRole('timer')).toBeNull();
    expect((button('Confirmar resposta') as HTMLButtonElement).disabled).toBe(true);
    click(correct(questionAt(0))[0].text);
    expect((button('Confirmar resposta') as HTMLButtonElement).disabled).toBe(false);
  });

  it('shows no feedback just by marking, and shows it after confirming: correct, the explanation and the locked alternatives', () => {
    const { container } = render(<SimuladoScreen />);
    fireEvent.click(screen.getByRole('radio', { name: /Modo estudo/ }));
    press('Iniciar simulado');
    const q = questionAt(0);
    click(correct(q)[0].text);
    expect(screen.queryByText('Correta.')).toBeNull();
    press('Confirmar resposta');

    const region = live(container)[0] as HTMLElement;
    expect(region.textContent).toContain('Correta.');
    expect(region.textContent).toContain(q.explanation);
    expect((screen.getAllByRole('radio') as HTMLInputElement[]).every((r) => r.disabled)).toBe(true);
    expect(screen.getAllByText('correta')).toHaveLength(1);
    expect(screen.getByText('sua resposta')).toBeTruthy();
  });

  it('says "Incorreta." and shows the correct alternative when the answer is wrong', () => {
    startStudy();
    const q = questionAt(0);
    click(wrong(q)[0].text);
    press('Confirmar resposta');
    expect(screen.getByText('Incorreta.')).toBeTruthy();
    expect(screen.getByText(`Resposta correta: ${correct(q).map((a) => a.letter).join(', ')}.`)).toBeTruthy();
  });

  it('goes to the next question and, on the last one, offers "Ver resultado"', () => {
    startStudy();
    studyRange(0, 1);
    expect(screen.getByRole('heading', { level: 2, name: 'Questão 2 de 25' })).toBeTruthy();
    studyRange(1, 24);
    expect(screen.getByRole('heading', { level: 2, name: 'Questão 25 de 25' })).toBeTruthy();
    answerCorrectly(questionAt(24));
    press('Confirmar resposta');
    expect(button('Ver resultado')).toBeTruthy();
  });

  it('keeps the focus on the same button when it turns from "Confirmar resposta" into "Próxima questão"', () => {
    startStudy();
    click(correct(questionAt(0))[0].text);
    const confirm = button('Confirmar resposta');
    confirm.focus();
    fireEvent.click(confirm);
    expect(document.activeElement).toBe(button('Próxima questão'));
  });
});

describe('SimuladoScreen — modo prova', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('shows the timer with the profile time, with no polite announcement every second', () => {
    startExam();
    const timer = screen.getByRole('timer', { name: 'Tempo restante' });
    expect(timer.textContent).toBe('30:00');
    expect(timer.getAttribute('aria-live')).not.toBe('polite');
    act(() => {
      jest.advanceTimersByTime(1000);
    });
    expect(timer.textContent).toBe('29:59');
  });

  it('gives no feedback and no confirm button, and lets the student change the answer', () => {
    startExam();
    const q = questionAt(0);
    click(wrong(q)[0].text);
    expect(screen.queryByText('Incorreta.')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Confirmar resposta' })).toBeNull();
    click(correct(q)[0].text);
    expect((control(correct(q)[0].text) as HTMLInputElement).checked).toBe(true);
    expect((control(wrong(q)[0].text) as HTMLInputElement).checked).toBe(false);
  });

  it('has a question navigator that says answered or blank and marks the current one', () => {
    startExam();
    const nav = screen.getByRole('navigation', { name: 'Navegação entre questões' });
    expect(within(nav).getAllByRole('button')).toHaveLength(25);
    expect(button('Questão 1, em branco').getAttribute('aria-current')).toBe('true');
    expect(button('Questão 2, em branco').getAttribute('aria-current')).toBeNull();
    click(correct(questionAt(0))[0].text);
    expect(button('Questão 1, respondida')).toBeTruthy();
    press('Questão 5, em branco');
    expect(screen.getByRole('heading', { level: 2, name: 'Questão 5 de 25' })).toBeTruthy();
  });

  it('moves with "Próxima questão" and "Questão anterior"', () => {
    startExam();
    press('Próxima questão');
    expect(screen.getByRole('heading', { level: 2, name: 'Questão 2 de 25' })).toBeTruthy();
    press('Questão anterior');
    expect(screen.getByRole('heading', { level: 2, name: 'Questão 1 de 25' })).toBeTruthy();
  });

  it('announces 5 minutes and 1 minute left in a polite region', () => {
    const { container } = render(<SimuladoScreen />);
    fireEvent.click(screen.getByRole('radio', { name: /Modo prova/ }));
    press('Iniciar simulado');
    const region = live(container)[0] as HTMLElement;
    expect(region.textContent).toBe('');
    act(() => {
      jest.advanceTimersByTime((30 * 60 - 5 * 60) * 1000);
    });
    expect(region.textContent).toBe('Faltam 5 minutos.');
    act(() => {
      jest.advanceTimersByTime(4 * 60 * 1000);
    });
    expect(region.textContent).toBe('Falta 1 minuto.');
  });

  it('asks for confirmation before sending, counting the blank questions, and can go back', () => {
    startExam();
    click(correct(questionAt(0))[0].text);
    press('Finalizar simulado');
    expect(screen.getByText(/Você deixou 24 questões em branco\. Elas contam como erradas\./)).toBeTruthy();
    press('Voltar às questões');
    expect(screen.queryByText(/Você deixou/)).toBeNull();
    expect(screen.getByRole('heading', { level: 2, name: 'Questão 1 de 25' })).toBeTruthy();
  });

  it('moves the focus to the confirmation heading when the student asks to finish', () => {
    startExam();
    press('Finalizar simulado');
    expect(document.activeElement).toBe(screen.getByRole('heading', { level: 3, name: 'Enviar o simulado?' }));
  });

  it('says "1 questão em branco" in the singular', () => {
    startExam();
    for (let i = 0; i < 24; i += 1) {
      answerCorrectly(questionAt(i));
      press('Próxima questão');
    }
    press('Finalizar simulado');
    expect(screen.getByText(/Você deixou 1 questão em branco\./)).toBeTruthy();
  });

  it('sends the exam automatically when the time runs out and says so', () => {
    startExam();
    click(correct(questionAt(0))[0].text);
    act(() => {
      jest.advanceTimersByTime(30 * 60 * 1000);
    });
    expect(screen.getByRole('heading', { level: 2, name: 'Resultado' })).toBeTruthy();
    expect(screen.getByText('O tempo acabou e o simulado foi enviado automaticamente.')).toBeTruthy();
    expect(screen.getByText('Você acertou 1 de 25 (4%).')).toBeTruthy();
  });
});

describe('SimuladoScreen — resultado', () => {
  it('in study mode shows hits, percentage and the table by domain, with no pass/fail and no review list', () => {
    startStudy();
    studyRange(0, 25);
    expect(screen.getByRole('heading', { level: 2, name: 'Resultado' })).toBeTruthy();
    expect(screen.getByText('Você acertou 25 de 25 (100%).')).toBeTruthy();
    const table = screen.getByRole('table', { name: 'Resultado por domínio' });
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows.map((r) => within(r).getAllByRole('cell').map((c) => c.textContent))).toEqual([
      ['10 de 10', '100%'],
      ['7 de 7', '100%'],
      ['5 de 5', '100%'],
      ['3 de 3', '100%'],
    ]);
    expect(screen.queryByText(/Aprovado|Não aprovado/)).toBeNull();
    expect(screen.queryByText('Explicação:')).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Revisão das questões' })).toBeNull();
  });

  it('builds the domain table with a caption and header cells scoped to columns and rows', () => {
    startStudy();
    studyRange(0, 25);
    const table = screen.getByRole('table', { name: 'Resultado por domínio' });
    expect(table.querySelector('caption')?.textContent).toBe('Resultado por domínio');
    const columns = Array.from(table.querySelectorAll('thead th'));
    expect(columns.map((th) => [th.textContent, th.getAttribute('scope')])).toEqual([
      ['Domínio', 'col'],
      ['Acertos', 'col'],
      ['Percentual', 'col'],
    ]);
    const rowHeaders = Array.from(table.querySelectorAll('tbody th'));
    expect(rowHeaders.map((th) => [th.textContent, th.getAttribute('scope')])).toEqual(
      fixture.domains.map((d) => [d.name, 'row']),
    );
  });

  it('in exam mode shows approved against the fictitious cut, every explanation and the correct letters', () => {
    startExam();
    fixture.questions.forEach((q) => {
      answerCorrectly(q);
      if (q !== fixture.questions[24]) press('Próxima questão');
    });
    press('Finalizar simulado');
    press('Confirmar envio');
    expect(screen.getByText('Você acertou 25 de 25 (100%).')).toBeTruthy();
    expect(screen.getByText('Aprovado')).toBeTruthy();
    expect(screen.getByText(/Nota de corte: 70% \(fictícia\)/)).toBeTruthy();
    expect(screen.getByRole('heading', { level: 3, name: 'Revisão das questões' })).toBeTruthy();
    expect(screen.getAllByText('Explicação:')).toHaveLength(25);
    expect(screen.getAllByText(/Resposta correta:/)).toHaveLength(25);
  });

  it('in exam mode shows not approved with every question blank, and the blank answers in the review', () => {
    startExam();
    press('Finalizar simulado');
    press('Confirmar envio');
    expect(screen.getByText('Você acertou 0 de 25 (0%).')).toBeTruthy();
    expect(screen.getByText('Não aprovado')).toBeTruthy();
    expect(screen.getAllByText(/Sua resposta: em branco/)).toHaveLength(25);
  });

  it('moves the focus to the result heading', () => {
    startExam();
    press('Finalizar simulado');
    press('Confirmar envio');
    expect(document.activeElement).toBe(screen.getByRole('heading', { level: 2, name: 'Resultado' }));
  });

  it('restarts with "Refazer simulado": back to the mode choice, answers cleared, same questions', () => {
    startExam();
    click(correct(questionAt(0))[0].text);
    press('Finalizar simulado');
    press('Confirmar envio');
    press('Refazer simulado');
    expect(screen.getByRole('heading', { level: 2, name: 'Escolha o modo' })).toBeTruthy();
    fireEvent.click(screen.getByRole('radio', { name: 'Modo prova' }));
    press('Iniciar simulado');
    expect(screen.getByRole('group', { name: questionAt(0).statement })).toBeTruthy();
    expect((screen.getAllByRole('radio') as HTMLInputElement[]).every((r) => !r.checked)).toBe(true);
  });
});
