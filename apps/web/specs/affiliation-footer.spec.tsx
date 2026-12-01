import React from 'react';
import { render, screen } from '@testing-library/react';
import { AFFILIATION_FOOTER_TEXT, AffiliationFooter } from '../src/components/affiliation-footer';
import { certificationAffiliationText } from '../src/lib/affiliation-text';

describe('AffiliationFooter', () => {
  it('is a contentinfo landmark with the non-affiliation text of the product rules (REGRAS, seção 6)', () => {
    render(<AffiliationFooter />);
    const footer = screen.getByRole('contentinfo');
    expect(footer.textContent).toBe(AFFILIATION_FOOTER_TEXT);
    expect(AFFILIATION_FOOTER_TEXT).toBe('O StudyForge é uma plataforma independente e não é afiliado à AWS nem a outras certificadoras. Os nomes das certificações pertencem aos seus respectivos donos.');
  });
});

describe('certificationAffiliationText', () => {
  it('names the provider and the certification, both taken from the arguments', () => {
    expect(certificationAffiliationText('Exemplo', 'Certificação Fictícia')).toBe('O StudyForge não é afiliado a Exemplo. Certificação Fictícia é uma certificação de Exemplo.');
    expect(certificationAffiliationText('Outro Provedor', 'Prova X')).toBe('O StudyForge não é afiliado a Outro Provedor. Prova X é uma certificação de Outro Provedor.');
  });
});
