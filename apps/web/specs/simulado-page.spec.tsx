import React from 'react';
import { render, screen } from '@testing-library/react';
import SimuladoPage, { metadata } from '../src/app/simulado/page';

describe('/simulado', () => {
  it('renders the header with Simulados as the current page, and the screen inside main', () => {
    render(<SimuladoPage />);

    expect(screen.getByRole('banner')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Simulados' }).getAttribute('aria-current')).toBe('page');
    expect(screen.getByRole('main')).toBeTruthy();
    expect(screen.getByRole('heading', { level: 1, name: 'Simulado' })).toBeTruthy();
    expect(screen.getByRole('heading', { level: 2, name: 'Monte o simulado' })).toBeTruthy();
  });

  it('sets the page title', () => {
    expect(metadata.title).toBe('Simulado — StudyForge');
  });
});
