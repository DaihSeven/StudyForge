import { err, ok, type Result } from '@studyforge/shared/domain';
import type { ExamProfileProps } from '@studyforge/quiz/domain';

export type GuideIssueCode =
  | 'MISSING_SECTION'
  | 'DUPLICATE_SECTION'
  | 'INVALID_TABLE_HEADER'
  | 'INVALID_TABLE_ROW'
  | 'TEMPLATE_NOT_FILLED'
  | 'MISSING_FIELD'
  | 'DUPLICATE_FIELD'
  | 'UNKNOWN_FIELD'
  | 'INVALID_NUMBER'
  | 'INVALID_ORIGIN'
  | 'EMPTY_TABLE'
  | 'DUPLICATE_DOMAIN_CODE'
  | 'MISSING_DOMAIN_DESCRIPTION'
  | 'UNKNOWN_DOMAIN_DESCRIPTION'
  | 'DOMAIN_NAME_MISMATCH'
  | 'EMPTY_DOMAIN_DESCRIPTION'
  | 'DUPLICATE_DOMAIN_DESCRIPTION';

/** Um problema do guia, com arquivo e linha (1-based; 0 = o arquivo todo). */
export interface GuideIssue {
  readonly file: string;
  readonly line: number;
  readonly code: GuideIssueCode;
  readonly message: string;
}

/** De onde veio um valor: transcrito do guia oficial ou decidido pela autora (com o motivo). */
export type GuideOrigin = { readonly kind: 'OFFICIAL' } | { readonly kind: 'AUTHOR'; readonly reason: string };

export interface ParsedGuide {
  readonly fileName: string;
  readonly profile: ExamProfileProps;
  readonly origins: {
    readonly fields: Readonly<Record<string, GuideOrigin>>;
    readonly questionTypes: readonly GuideOrigin[];
    readonly domains: readonly GuideOrigin[];
  };
}

export const FIELD_LABELS = {
  provider: 'Provedor',
  name: 'Nome da certificação',
  code: 'Código da prova',
  guideVersion: 'Versão do guia',
  totalQuestions: 'Total de questões da prova',
  examSizes: 'Tamanhos do simulado geral',
  durationMinutes: 'Tempo (minutos)',
  passingScorePercent: 'Nota de corte (%)',
  officialPassingScore: 'Pontuação oficial de aprovação',
} as const;

const SECTION = {
  profile: '## Perfil da prova',
  types: '### Tipos de questão',
  domains: '### Domínios e pesos',
  descriptions: '## Descrição do conteúdo de cada domínio',
} as const;

const strip = (text: string) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const isPlaceholder = (cell: string) => /^<.*>$/.test(cell.trim());

interface Row {
  readonly line: number;
  readonly cells: readonly string[];
}

/**
 * Lê um guia em Markdown no formato de `docs/certificacoes/_modelo.md` e devolve as PROPRIEDADES do perfil. Só traduz o texto: quem valida
 * as regras (pesos somam 100, tamanhos dentro do total, formatos...) é `ExamProfile.create`. Devolve TODOS os problemas do arquivo, com linha.
 * Função pura: não lê arquivo.
 */
export function parseGuideMarkdown(fileName: string, content: string): Result<ParsedGuide, readonly GuideIssue[]> {
  const issues: GuideIssue[] = [];
  const issue = (line: number, code: GuideIssueCode, message: string) => issues.push({ file: fileName, line, code, message });
  const lines = content.replace(/^\uFEFF/, '').split(/\r?\n/);

  // 1) divide em seções pelos títulos exatos (níveis 1 a 3); títulos desconhecidos fecham a seção atual e o conteúdo deles é ignorado
  type Key = keyof typeof SECTION;
  const sections = new Map<Key, { line: number; rows: Row[] }>();
  const descriptions: { line: number; code: string; name: string; text: string[] }[] = [];
  let current: Key | 'ignored' | null = null;
  let inDescriptions = false;
  let block: (typeof descriptions)[number] | null = null;
  lines.forEach((raw, index) => {
    const line = index + 1;
    const text = raw.trim();
    const level = /^(#{1,3})\s/.exec(text)?.[1].length ?? 0;
    if (level > 0) {
      block = null;
      const known = (Object.keys(SECTION) as Key[]).find((key) => strip(SECTION[key]) === strip(text));
      if (known) {
        inDescriptions = known === 'descriptions';
        if (sections.has(known)) {
          issue(line, 'DUPLICATE_SECTION', `A seção "${SECTION[known]}" aparece mais de uma vez.`);
          current = 'ignored';
        } else {
          sections.set(known, { line, rows: [] });
          current = known;
        }
        return;
      }
      const sub = level === 3 && inDescriptions ? /^###\s+(\S+?)\s*:\s*(.+)$/.exec(text) : null;
      if (sub) {
        block = { line, code: sub[1], name: sub[2].trim(), text: [] };
        descriptions.push(block);
        current = 'descriptions';
        return;
      }
      if (level <= 2) {
        inDescriptions = false;
      }
      current = 'ignored';
      return;
    }
    if (block) {
      block.text.push(raw);
      return;
    }
    if (current && current !== 'ignored' && current !== 'descriptions' && text.startsWith('|')) {
      sections.get(current)?.rows.push({ line, cells: splitRow(text) });
    }
  });

  for (const key of ['profile', 'types', 'domains', 'descriptions'] as Key[]) {
    if (!sections.has(key)) {
      issue(0, 'MISSING_SECTION', `Falta a seção "${SECTION[key]}".`);
    }
  }

  // 2) campos do perfil
  const fields = new Map<string, { line: number; value: string; origin: GuideOrigin | null }>();
  const profileRows = tableRows(sections.get('profile'), ['Campo', 'Valor', 'Origem'], issue);
  for (const row of profileRows) {
    const [label, value, origin] = row.cells;
    if (isPlaceholder(label) || (label === '' && value === '' && origin === '')) {
      issue(row.line, 'TEMPLATE_NOT_FILLED', 'Linha do modelo sem preencher.');
      continue;
    }
    const key = (Object.keys(FIELD_LABELS) as (keyof typeof FIELD_LABELS)[]).find((candidate) => strip(FIELD_LABELS[candidate]) === strip(label));
    if (!key) {
      issue(row.line, 'UNKNOWN_FIELD', `Campo desconhecido "${label}".`);
      continue;
    }
    const previous = fields.get(key);
    if (previous) {
      issue(row.line, 'DUPLICATE_FIELD', `O campo "${FIELD_LABELS[key]}" aparece duas vezes (linhas ${previous.line} e ${row.line}).`);
      continue;
    }
    fields.set(key, { line: row.line, value, origin: parseOrigin(origin, row.line, issue) });
  }
  const text = (key: keyof typeof FIELD_LABELS): string => {
    const field = fields.get(key);
    if (!field) {
      if (sections.has('profile')) {
        issue(sections.get('profile')?.line ?? 0, 'MISSING_FIELD', `Falta o campo "${FIELD_LABELS[key]}".`);
      }
      return '';
    }
    if (field.value === '' || isPlaceholder(field.value)) {
      issue(field.line, 'TEMPLATE_NOT_FILLED', `O campo "${FIELD_LABELS[key]}" está vazio ou com o texto do modelo.`);
      return '';
    }
    return field.value;
  };
  const integer = (key: keyof typeof FIELD_LABELS, percent = false): number => {
    const value = text(key);
    return value === '' ? Number.NaN : toInteger(value, percent, fields.get(key)?.line ?? 0, FIELD_LABELS[key], issue);
  };
  const sizes = (): number[] => {
    const value = text('examSizes');
    if (value === '') {
      return [];
    }
    return value.split(',').map((part) => toInteger(part.trim(), false, fields.get('examSizes')?.line ?? 0, FIELD_LABELS.examSizes, issue));
  };

  const provider = text('provider');
  const name = text('name');
  const code = text('code');
  const guideVersion = text('guideVersion');
  const totalQuestions = integer('totalQuestions');
  const examSizes = sizes();
  const durationMinutes = integer('durationMinutes');
  const passingScorePercent = integer('passingScorePercent', true);
  const officialPassingScore = text('officialPassingScore');

  // 3) tipos de questão
  const questionTypes: { alternatives: number; correct: number }[] = [];
  const typeOrigins: GuideOrigin[] = [];
  const typeRows = tableRows(sections.get('types'), ['Nº de alternativas', 'Nº de corretas', 'Origem'], issue);
  if (sections.has('types') && typeRows.length === 0) {
    issue(sections.get('types')?.line ?? 0, 'EMPTY_TABLE', 'A tabela "Tipos de questão" não tem nenhuma linha.');
  }
  for (const row of typeRows) {
    if (isRowBlank(row)) {
      issue(row.line, 'TEMPLATE_NOT_FILLED', 'Linha do modelo sem preencher.');
      continue;
    }
    questionTypes.push({
      alternatives: toInteger(row.cells[0], false, row.line, 'Nº de alternativas', issue),
      correct: toInteger(row.cells[1], false, row.line, 'Nº de corretas', issue),
    });
    typeOrigins.push(parseOrigin(row.cells[2], row.line, issue) ?? { kind: 'OFFICIAL' });
  }

  // 4) domínios
  const domains: { id: string; name: string; description: string; weightPercent: number }[] = [];
  const domainOrigins: GuideOrigin[] = [];
  const domainRows = tableRows(sections.get('domains'), ['Código', 'Nome', 'Peso (%)', 'Origem'], issue);
  if (sections.has('domains') && domainRows.length === 0) {
    issue(sections.get('domains')?.line ?? 0, 'EMPTY_TABLE', 'A tabela "Domínios e pesos" não tem nenhuma linha.');
  }
  const seenCodes = new Map<string, number>();
  for (const row of domainRows) {
    if (isRowBlank(row)) {
      issue(row.line, 'TEMPLATE_NOT_FILLED', 'Linha do modelo sem preencher.');
      continue;
    }
    const [domainCode, domainName, weight, origin] = row.cells;
    if (seenCodes.has(domainCode)) {
      issue(row.line, 'DUPLICATE_DOMAIN_CODE', `O código de domínio "${domainCode}" aparece nas linhas ${seenCodes.get(domainCode)} e ${row.line}.`);
    }
    seenCodes.set(domainCode, row.line);
    const block = descriptions.find((candidate) => candidate.code === domainCode);
    const body = block ? block.text.join('\n').trim() : '';
    if (!block) {
      issue(row.line, 'MISSING_DOMAIN_DESCRIPTION', `O domínio "${domainCode}" não tem bloco "### ${domainCode}: <nome>" na descrição.`);
    } else if (block.name !== domainName) {
      issue(block.line, 'DOMAIN_NAME_MISMATCH', `O nome do domínio "${domainCode}" na descrição ("${block.name}") é diferente do da tabela ("${domainName}").`);
    }
    if (block && (body === '' || isPlaceholder(body))) {
      issue(block.line, body === '' ? 'EMPTY_DOMAIN_DESCRIPTION' : 'TEMPLATE_NOT_FILLED', `A descrição do domínio "${domainCode}" está vazia ou com o texto do modelo.`);
    }
    domains.push({ id: domainCode, name: domainName, description: body, weightPercent: toInteger(weight, true, row.line, 'Peso (%)', issue) });
    domainOrigins.push(parseOrigin(origin, row.line, issue) ?? { kind: 'OFFICIAL' });
  }
  const tableCodes = new Set(domainRows.map((row) => row.cells[0]));
  const seenBlocks = new Set<string>();
  for (const block of descriptions) {
    if (seenBlocks.has(block.code)) {
      issue(block.line, 'DUPLICATE_DOMAIN_DESCRIPTION', `Há mais de um bloco de descrição para o domínio "${block.code}".`);
    }
    seenBlocks.add(block.code);
    if (sections.has('domains') && !tableCodes.has(block.code)) {
      issue(block.line, 'UNKNOWN_DOMAIN_DESCRIPTION', `O bloco "${block.code}" não corresponde a nenhum domínio da tabela.`);
    }
  }

  if (issues.length > 0) {
    return err(issues.sort((a, b) => a.line - b.line));
  }
  const originOf = (key: keyof typeof FIELD_LABELS): GuideOrigin => fields.get(key)?.origin ?? { kind: 'OFFICIAL' };
  return ok({
    fileName,
    profile: {
      certification: { provider, name, code },
      guideVersion,
      totalQuestions,
      examSizes,
      domains,
      questionTypes,
      durationMinutes,
      passingScorePercent,
      officialPassingScore,
    },
    origins: {
      fields: Object.fromEntries((Object.keys(FIELD_LABELS) as (keyof typeof FIELD_LABELS)[]).map((key) => [FIELD_LABELS[key], originOf(key)])),
      questionTypes: typeOrigins,
      domains: domainOrigins,
    },
  });
}

function splitRow(line: string): string[] {
  const inner = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return inner.split('|').map((cell) => cell.trim());
}

const isSeparator = (row: Row) => row.cells.length > 0 && row.cells.every((cell) => /^:?-{3,}:?$/.test(cell));
const isRowBlank = (row: Row) => row.cells.every((cell) => cell === '' || isPlaceholder(cell));

/** As linhas de dados de uma tabela (sem o cabeçalho e o separador), conferindo o cabeçalho e o número de colunas. */
function tableRows(section: { line: number; rows: Row[] } | undefined, header: readonly string[], issue: (line: number, code: GuideIssueCode, message: string) => void): Row[] {
  if (!section || section.rows.length === 0) {
    return [];
  }
  const [head, ...rest] = section.rows;
  if (head.cells.map(strip).join('|') !== header.map(strip).join('|')) {
    issue(head.line, 'INVALID_TABLE_HEADER', `O cabeçalho da tabela deve ser: ${header.join(' | ')}.`);
    return [];
  }
  const data = rest.filter((row) => !isSeparator(row));
  return data.filter((row) => {
    if (row.cells.length !== header.length) {
      issue(row.line, 'INVALID_TABLE_ROW', `A linha deve ter ${header.length} colunas, tem ${row.cells.length}.`);
      return false;
    }
    return true;
  });
}

function toInteger(value: string, percent: boolean, line: number, label: string, issue: (line: number, code: GuideIssueCode, message: string) => void): number {
  const cleaned = percent ? value.replace(/%$/, '').trim() : value.trim();
  if (!/^\d+$/.test(cleaned)) {
    issue(line, 'INVALID_NUMBER', `"${label}" precisa ser um número inteiro, veio "${value}".`);
    return Number.NaN;
  }
  return Number(cleaned);
}

function parseOrigin(value: string, line: number, issue: (line: number, code: GuideIssueCode, message: string) => void): GuideOrigin | null {
  const normalized = strip(value);
  if (normalized === 'guia oficial') {
    return { kind: 'OFFICIAL' };
  }
  const author = /^decisao da autora:\s*(\S.*)$/.exec(normalized);
  if (author) {
    return { kind: 'AUTHOR', reason: value.slice(value.indexOf(':') + 1).trim() };
  }
  issue(line, 'INVALID_ORIGIN', value === '' ? 'A coluna Origem é obrigatória: "guia oficial" ou "decisão da autora: <motivo>".' : `Origem inválida "${value}": use "guia oficial" ou "decisão da autora: <motivo>".`);
  return null;
}
