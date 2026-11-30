import React from 'react';
import { render, screen } from '@testing-library/react';
import { AppHeader } from '../src/components/app-header';

describe('AppHeader', () => {
  it('shows the logo and the mentor placeholder with the MENTOR chip', () => {
    render(<AppHeader />);

    expect(screen.getByText('STUDYFORGE')).toBeTruthy();
    expect(screen.getByText('[NOME DO MENTOR]')).toBeTruthy();
    expect(screen.getByText('MENTOR')).toBeTruthy();
  });

  it('marks Rascunhos as the current page when current is "rascunhos"', () => {
    render(<AppHeader current="rascunhos" />);

    const link = screen.getByRole('link', { name: 'Rascunhos' });
    expect(link.getAttribute('aria-current')).toBe('page');
    expect(link.getAttribute('href')).toBe('/rascunhos/novo');
    expect(screen.getByRole('link', { name: 'Simulados' }).getAttribute('aria-current')).toBeNull();
  });

  it('links Simulados to /simulado and marks it as the current page when current is "simulado"', () => {
    render(<AppHeader current="simulado" />);

    const link = screen.getByRole('link', { name: 'Simulados' });
    expect(link.getAttribute('href')).toBe('/simulado');
    expect(link.getAttribute('aria-current')).toBe('page');
    expect(screen.getByRole('link', { name: 'Rascunhos' }).getAttribute('aria-current')).toBeNull();
  });

  it('marks no link as current when no page is given', () => {
    render(<AppHeader />);

    expect(screen.getAllByRole('link').every((link) => link.getAttribute('aria-current') === null)).toBe(true);
  });

  it('shows Resultados as not available yet, without a fake link', () => {
    render(<AppHeader />);

    expect(screen.queryByRole('link', { name: /Resultados/ })).toBeNull();
    expect(screen.getByText('Resultados').parentElement?.getAttribute('aria-disabled')).toBe('true');
  });
});
