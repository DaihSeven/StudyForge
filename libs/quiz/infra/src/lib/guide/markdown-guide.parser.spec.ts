import { ExamProfile } from '@studyforge/quiz/domain';
import { edit, VALID_GUIDE } from '../../testing/guide-fixtures';
import { parseGuideMarkdown, type GuideIssue, type GuideIssueCode, type ParsedGuide } from './markdown-guide.parser';

const FILE = 'exemplo-fic-01.md';
const parse = (text: string) => parseGuideMarkdown(FILE, text);
const issuesOf = (text: string): readonly GuideIssue[] => {
  const result = parse(text);
  if (result.isOk()) {
    throw new Error('esperava erros, mas o guia foi aceito');
  }
  return result.error;
};
const codesOf = (text: string): GuideIssueCode[] => issuesOf(text).map((i) => i.code);
const lineOf = (text: string, fragment: string) => text.split('\n').findIndex((l) => l.includes(fragment)) + 1;

describe('parseGuideMarkdown — guia fictício válido', () => {
  let guide: ParsedGuide;
  beforeAll(() => {
    guide = parse(VALID_GUIDE).getOrThrow();
  });

  it('reads the profile fields from the table', () => {
    expect(guide.fileName).toBe(FILE);
    expect(guide.profile).toMatchObject({
      certification: { provider: 'Exemplo', name: 'Certificação Fictícia', code: 'FIC-01' },
      guideVersion: 'ficticia-1',
      totalQuestions: 65,
      examSizes: [25, 65],
      durationMinutes: 90,
      passingScorePercent: 70,
      officialPassingScore: '700 de 1.000',
    });
  });

  it('reads the two question formats, 4/1 and 5/2', () => {
    expect(guide.profile.questionTypes).toEqual([{ alternatives: 4, correct: 1 }, { alternatives: 5, correct: 2 }]);
  });

  it('reads the domains in the order of the table, each with the description of its own block', () => {
    expect(guide.profile.domains.map((d) => [d.id, d.name, d.weightPercent])).toEqual([
      ['D1', 'Conceitos fictícios', 40],
      ['D2', 'Segurança fictícia', 30],
      ['D3', 'Tecnologia fictícia', 20],
      ['D4', 'Custos fictícios', 10],
    ]);
    expect(guide.profile.domains[0].description).toBe('Descrição fictícia do primeiro domínio.\nSegunda linha da descrição.');
    expect(guide.profile.domains[3].description).toBe('Descrição fictícia do quarto domínio.');
  });

  it('reads the origin of every row: official or the author’s decision with the reason', () => {
    expect(guide.origins.fields['Provedor']).toEqual({ kind: 'OFFICIAL' });
    expect(guide.origins.fields['Nota de corte (%)']).toEqual({ kind: 'AUTHOR', reason: 'conversão de 700 de 1.000 pontos para percentual' });
    expect(guide.origins.questionTypes).toEqual([{ kind: 'OFFICIAL' }, { kind: 'AUTHOR', reason: 'o guia não dá o número exato de corretas' }]);
    expect(guide.origins.domains).toHaveLength(4);
  });

  it('produces properties that pass ExamProfile.create (the domain validation)', () => {
    expect(ExamProfile.create(guide.profile).isOk()).toBe(true);
  });

  it('takes the provider from the guide, nothing fixed in the code', () => {
    const other = edit(VALID_GUIDE, '| Provedor | Exemplo |', '| Provedor | Nuvem Fictícia |');
    expect(parse(other).getOrThrow().profile.certification.provider).toBe('Nuvem Fictícia');
  });

  describe('tolerâncias', () => {
    it('accepts CRLF line endings and a BOM', () => {
      const crlf = `\uFEFF${VALID_GUIDE.replace(/\n/g, '\r\n')}`;
      expect(parse(crlf).getOrThrow().profile.domains).toHaveLength(4);
    });
    it('accepts extra spaces in the cells and a percent sign in the weights and in the passing score', () => {
      let text = edit(VALID_GUIDE, '| D1 | Conceitos fictícios | 40 |', '|   D1   |  Conceitos fictícios  |  40%  |');
      text = edit(text, '| Nota de corte (%) | 70 |', '| Nota de corte (%) | 70% |');
      const profile = parse(text).getOrThrow().profile;
      expect(profile.domains[0]).toMatchObject({ id: 'D1', name: 'Conceitos fictícios', weightPercent: 40 });
      expect(profile.passingScorePercent).toBe(70);
    });
    it('accepts the labels in another case and without accents, and "decisao da autora" without the accent', () => {
      let text = edit(VALID_GUIDE, '| Tempo (minutos) |', '| tempo (MINUTOS) |');
      text = edit(text, '| Código da prova |', '| Codigo da prova |');
      text = edit(text, 'decisão da autora: tamanhos', 'Decisao da Autora: tamanhos');
      expect(parse(text).isOk()).toBe(true);
    });
    it('ignores text and unknown headings outside the known sections, and a heading of level 4 inside a description is kept as text', () => {
      let text = edit(VALID_GUIDE, '## Perfil da prova', 'Texto solto antes.\n\n## Perfil da prova');
      text = text + '\n## Observações\n\nNotas da autora.\n\n| a | b |\n| --- | --- |\n| 1 | 2 |\n';
      expect(parse(text).isOk()).toBe(true);
      const withSub = edit(VALID_GUIDE, 'Segunda linha da descrição.', '#### Subtítulo\n\nSegunda linha da descrição.');
      expect(parse(withSub).getOrThrow().profile.domains[0].description).toContain('#### Subtítulo');
    });
    it('accepts the profile fields in any order', () => {
      const text = edit(edit(VALID_GUIDE, '| Provedor | Exemplo | guia oficial |\n', ''), '| Pontuação oficial de aprovação | 700 de 1.000 | guia oficial |', '| Pontuação oficial de aprovação | 700 de 1.000 | guia oficial |\n| Provedor | Exemplo | guia oficial |');
      expect(parse(text).getOrThrow().profile.certification.provider).toBe('Exemplo');
    });
  });
});

describe('parseGuideMarkdown — guia inválido (erros com arquivo e linha)', () => {
  describe('campos do perfil', () => {
    it.each([
      ['Provedor', '| Provedor | Exemplo | guia oficial |\n'],
      ['Nome da certificação', '| Nome da certificação | Certificação Fictícia | guia oficial |\n'],
      ['Código da prova', '| Código da prova | FIC-01 | guia oficial |\n'],
      ['Versão do guia', '| Versão do guia | ficticia-1 | guia oficial |\n'],
      ['Total de questões da prova', '| Total de questões da prova | 65 | guia oficial |\n'],
      ['Tamanhos do simulado geral', '| Tamanhos do simulado geral | 25, 65 | decisão da autora: tamanhos oferecidos no produto |\n'],
      ['Tempo (minutos)', '| Tempo (minutos) | 90 | guia oficial |\n'],
      ['Nota de corte (%)', '| Nota de corte (%) | 70 | decisão da autora: conversão de 700 de 1.000 pontos para percentual |\n'],
      ['Pontuação oficial de aprovação', '| Pontuação oficial de aprovação | 700 de 1.000 | guia oficial |\n'],
    ])('reports MISSING_FIELD naming the field "%s" when its row is missing', (label, row) => {
      const issues = issuesOf(edit(VALID_GUIDE, row, ''));
      expect(issues).toHaveLength(1);
      expect(issues[0]).toMatchObject({ code: 'MISSING_FIELD', file: FILE });
      expect(issues[0].message).toContain(label);
    });

    it('reports DUPLICATE_FIELD with both lines', () => {
      const text = edit(VALID_GUIDE, '| Provedor | Exemplo | guia oficial |', '| Provedor | Exemplo | guia oficial |\n| Provedor | Outro | guia oficial |');
      const [found] = issuesOf(text);
      expect(found.code).toBe('DUPLICATE_FIELD');
      expect(found.message).toContain(`${lineOf(text, '| Provedor | Exemplo')} e ${lineOf(text, '| Provedor | Outro')}`);
    });

    it('reports UNKNOWN_FIELD for a typo in a label (and MISSING_FIELD for the one that was meant)', () => {
      const codes = codesOf(edit(VALID_GUIDE, '| Tempo (minutos) |', '| Tempo da prova |'));
      expect(codes).toEqual(expect.arrayContaining(['UNKNOWN_FIELD', 'MISSING_FIELD']));
    });

    it.each([
      ['Total de questões da prova', '| Total de questões da prova | 65 |', '| Total de questões da prova | sessenta |'],
      ['Total de questões da prova', '| Total de questões da prova | 65 |', '| Total de questões da prova | 65,5 |'],
      ['Tempo (minutos)', '| Tempo (minutos) | 90 |', '| Tempo (minutos) | -90 |'],
      ['Tempo (minutos) ', '| Tempo (minutos) | 90 |', '| Tempo (minutos) | 1h30 |'],
      ['Nota de corte (%)', '| Nota de corte (%) | 70 |', '| Nota de corte (%) | setenta |'],
      ['Tamanhos do simulado geral', '| Tamanhos do simulado geral | 25, 65 |', '| Tamanhos do simulado geral | 25, abc |'],
      ['Tamanhos do simulado geral', '| Tamanhos do simulado geral | 25, 65 |', '| Tamanhos do simulado geral | 25,, 65 |'],
      ['Peso (%)', '| D1 | Conceitos fictícios | 40 |', '| D1 | Conceitos fictícios | quarenta |'],
      ['Nº de alternativas', '| 4 | 1 |', '| quatro | 1 |'],
      ['Nº de corretas', '| 5 | 2 |', '| 5 | dois |'],
    ])('reports INVALID_NUMBER with the line for a bad value in "%s"', (_label, from, to) => {
      const text = edit(VALID_GUIDE, from, to);
      const found = issuesOf(text).find((i) => i.code === 'INVALID_NUMBER');
      expect(found).toBeDefined();
      expect(found?.line).toBe(lineOf(text, to));
    });

    it('reports an empty value as TEMPLATE_NOT_FILLED', () => {
      expect(codesOf(edit(VALID_GUIDE, '| Versão do guia | ficticia-1 |', '| Versão do guia |  |'))).toEqual(['TEMPLATE_NOT_FILLED']);
    });
  });

  describe('Origem', () => {
    it('reports INVALID_ORIGIN when the column is empty or has another word', () => {
      expect(codesOf(edit(VALID_GUIDE, '| Provedor | Exemplo | guia oficial |', '| Provedor | Exemplo |  |'))).toContain('INVALID_ORIGIN');
      expect(codesOf(edit(VALID_GUIDE, '| Provedor | Exemplo | guia oficial |', '| Provedor | Exemplo | segundo o site |'))).toContain('INVALID_ORIGIN');
    });
    it('requires a reason after "decisão da autora:"', () => {
      expect(codesOf(edit(VALID_GUIDE, 'decisão da autora: tamanhos oferecidos no produto', 'decisão da autora:'))).toContain('INVALID_ORIGIN');
      expect(codesOf(edit(VALID_GUIDE, 'decisão da autora: tamanhos oferecidos no produto', 'decisão da autora'))).toContain('INVALID_ORIGIN');
    });
    it('requires the Origem column in the question types and in the domains', () => {
      expect(codesOf(edit(VALID_GUIDE, '| 4 | 1 | guia oficial |', '| 4 | 1 |  |'))).toContain('INVALID_ORIGIN');
      expect(codesOf(edit(VALID_GUIDE, '| D2 | Segurança fictícia | 30 | guia oficial |', '| D2 | Segurança fictícia | 30 | ? |'))).toContain('INVALID_ORIGIN');
    });
  });

  describe('seções e tabelas', () => {
    it.each([
      ['## Perfil da prova'],
      ['### Tipos de questão'],
      ['### Domínios e pesos'],
      ['## Descrição do conteúdo de cada domínio'],
    ])('reports MISSING_SECTION when "%s" is missing', (heading) => {
      expect(codesOf(edit(VALID_GUIDE, heading, '## Outro título'))).toContain('MISSING_SECTION');
    });
    it('reports DUPLICATE_SECTION for a repeated section', () => {
      expect(codesOf(VALID_GUIDE + '\n### Tipos de questão\n')).toContain('DUPLICATE_SECTION');
    });
    it('reports INVALID_TABLE_HEADER when the header columns are wrong', () => {
      expect(codesOf(edit(VALID_GUIDE, '| Código | Nome | Peso (%) | Origem |', '| Id | Nome | Peso (%) | Origem |'))).toContain('INVALID_TABLE_HEADER');
    });
    it('reports INVALID_TABLE_ROW when a row has the wrong number of columns', () => {
      const text = edit(VALID_GUIDE, '| D1 | Conceitos fictícios | 40 | guia oficial |', '| D1 | Conceitos fictícios | 40 |');
      const found = issuesOf(text).find((i) => i.code === 'INVALID_TABLE_ROW');
      expect(found?.line).toBe(lineOf(text, '| D1 | Conceitos fictícios | 40 |'));
    });
    it('reports EMPTY_TABLE for a table with only the header', () => {
      let text = edit(VALID_GUIDE, '| 4 | 1 | guia oficial |\n', '');
      text = edit(text, '| 5 | 2 | decisão da autora: o guia não dá o número exato de corretas |\n', '');
      expect(codesOf(text)).toContain('EMPTY_TABLE');
    });
  });

  describe('modelo não preenchido', () => {
    it('reports TEMPLATE_NOT_FILLED for blank and "<...>" rows', () => {
      const text = edit(VALID_GUIDE, '| D4 | Custos fictícios | 10 | guia oficial |', '| <código> | <nome> | <peso> | <origem> |');
      expect(codesOf(text)).toContain('TEMPLATE_NOT_FILLED');
      const blank = edit(VALID_GUIDE, '| D4 | Custos fictícios | 10 | guia oficial |', '|  |  |  |  |');
      expect(codesOf(blank)).toContain('TEMPLATE_NOT_FILLED');
    });
    it('reports a description that still has the template text', () => {
      const text = edit(VALID_GUIDE, 'Descrição fictícia do primeiro domínio.\nSegunda linha da descrição.', '<Transcrever do guia oficial.>');
      expect(codesOf(text)).toContain('TEMPLATE_NOT_FILLED');
    });
    it('the real template, once filled with FICTITIOUS values, is a valid guide (the template and the parser cannot drift apart)', () => {
      const fs = jest.requireActual<typeof import('node:fs')>('node:fs');
      const path = jest.requireActual<typeof import('node:path')>('node:path');
      let text = fs.readFileSync(path.resolve(__dirname, '../../../../../../docs/certificacoes/_modelo.md'), 'utf8');
      const fill = (from: string, to: string) => {
        text = edit(text, from, to);
      };
      fill('| Provedor | | |', '| Provedor | Exemplo | guia oficial |');
      fill('| Nome da certificação | | |', '| Nome da certificação | Certificação Fictícia | guia oficial |');
      fill('| Código da prova | | |', '| Código da prova | FIC-01 | guia oficial |');
      fill('| Versão do guia | | |', '| Versão do guia | ficticia-1 | guia oficial |');
      fill('| Total de questões da prova | | |', '| Total de questões da prova | 65 | guia oficial |');
      fill('| Tamanhos do simulado geral | | |', '| Tamanhos do simulado geral | 25, 65 | decisão da autora: tamanhos do produto |');
      fill('| Tempo (minutos) | | |', '| Tempo (minutos) | 90 | guia oficial |');
      fill('| Nota de corte (%) | | |', '| Nota de corte (%) | 70 | decisão da autora: conversão de 700 de 1.000 |');
      fill('| Pontuação oficial de aprovação | | |', '| Pontuação oficial de aprovação | 700 de 1.000 | guia oficial |');
      fill('| Nº de alternativas | Nº de corretas | Origem |\n| --- | --- | --- |\n| | | |', '| Nº de alternativas | Nº de corretas | Origem |\n| --- | --- | --- |\n| 4 | 1 | guia oficial |\n| 5 | 2 | decisão da autora: sem número exato no guia |');
      fill('| Código | Nome | Peso (%) | Origem |\n| --- | --- | --- | --- |\n| | | | |', '| Código | Nome | Peso (%) | Origem |\n| --- | --- | --- | --- |\n| D1 | Primeiro | 60 | guia oficial |\n| D2 | Segundo | 40 | guia oficial |');
      fill('### <Código do domínio>: <Nome do domínio>\n\n<Transcrever do guia oficial.>', '### D1: Primeiro\n\nTexto fictício 1.\n\n### D2: Segundo\n\nTexto fictício 2.');
      const parsed = parse(text);
      expect(parsed.isOk()).toBe(true);
      expect(ExamProfile.create(parsed.getOrThrow().profile).isOk()).toBe(true);
    });

    it('the real template file is refused as not filled', () => {
      const fs = jest.requireActual<typeof import('node:fs')>('node:fs');
      const path = jest.requireActual<typeof import('node:path')>('node:path');
      const template = fs.readFileSync(path.resolve(__dirname, '../../../../../../docs/certificacoes/_modelo.md'), 'utf8');
      expect(parse(template).isErr()).toBe(true);
    });
  });

  describe('domínios e descrições', () => {
    it('reports MISSING_DOMAIN_DESCRIPTION for a domain of the table with no description block', () => {
      const text = edit(VALID_GUIDE, '### D4: Custos fictícios\n\nDescrição fictícia do quarto domínio.\n', '');
      expect(codesOf(text)).toEqual(['MISSING_DOMAIN_DESCRIPTION']);
    });
    it('reports UNKNOWN_DOMAIN_DESCRIPTION for a block of a domain that is not in the table', () => {
      expect(codesOf(VALID_GUIDE + '\n### D9: Domínio que não existe\n\nTexto.\n')).toEqual(['UNKNOWN_DOMAIN_DESCRIPTION']);
    });
    it('reports DOMAIN_NAME_MISMATCH when the name in the description differs from the table', () => {
      expect(codesOf(edit(VALID_GUIDE, '### D2: Segurança fictícia', '### D2: Segurança'))).toEqual(['DOMAIN_NAME_MISMATCH']);
    });
    it('reports EMPTY_DOMAIN_DESCRIPTION for a block with only spaces', () => {
      expect(codesOf(edit(VALID_GUIDE, 'Descrição fictícia do segundo domínio.', '   '))).toEqual(['EMPTY_DOMAIN_DESCRIPTION']);
    });
    it('reports DUPLICATE_DOMAIN_CODE for a repeated code in the table', () => {
      expect(codesOf(edit(VALID_GUIDE, '| D2 | Segurança fictícia |', '| D1 | Segurança fictícia |'))).toContain('DUPLICATE_DOMAIN_CODE');
    });
    it('reports DUPLICATE_DOMAIN_DESCRIPTION for two blocks of the same domain', () => {
      expect(codesOf(VALID_GUIDE + '\n### D1: Conceitos fictícios\n\nOutra descrição.\n')).toContain('DUPLICATE_DOMAIN_DESCRIPTION');
    });
  });

  describe('relatório', () => {
    it('returns ALL the problems of the file at once, ordered by line, each with the file name', () => {
      let text = edit(VALID_GUIDE, '| Tempo (minutos) | 90 |', '| Tempo (minutos) | muito |');
      text = edit(text, '| Provedor | Exemplo | guia oficial |', '| Provedor | Exemplo |  |');
      text = edit(text, '### D4: Custos fictícios\n\nDescrição fictícia do quarto domínio.\n', '');
      const issues = issuesOf(text);
      expect(issues.map((i) => i.code).sort()).toEqual(['INVALID_NUMBER', 'INVALID_ORIGIN', 'MISSING_DOMAIN_DESCRIPTION']);
      expect(issues.every((i) => i.file === FILE && i.line > 0)).toBe(true);
      expect(issues.map((i) => i.line)).toEqual([...issues.map((i) => i.line)].sort((a, b) => a - b));
    });
    it('a file with no content at all is refused with every section missing', () => {
      expect(codesOf('')).toEqual(['MISSING_SECTION', 'MISSING_SECTION', 'MISSING_SECTION', 'MISSING_SECTION']);
    });
  });
});
