import type { LoadQuestionBankCommand, LoadQuestionBankReport } from '@studyforge/quiz/application';

/** Entrada e saída injetadas: o CLI é testado sem disco, sem banco e sem terminal. */
export interface LoadBankIo {
  readFile(path: string): Promise<string>;
  out(line: string): void;
  err(line: string): void;
}

export interface BankLoader {
  execute(command: LoadQuestionBankCommand): Promise<LoadQuestionBankReport>;
}

export type LoadBankArgs = { kind: 'run'; file: string; apply: boolean } | { kind: 'usage' } | { kind: 'error'; message: string };

export const LOAD_BANK_USAGE = [
  'Uso: node dist/apps/api/load-bank.js <arquivo.json> [--apply]',
  '',
  'Carrega questões no banco geral. O arquivo é um JSON { "questions": [ ... ] } no formato do contrato ExamQuestion.',
  'Sem --apply é um DRY-RUN: valida e relata, e NADA é gravado. Com --apply as questões aceitas são gravadas (é a aprovação do admin).',
  'Códigos de saída: 0 tudo aceito; 1 houve questões rejeitadas; 2 erro de uso ou de arquivo.',
];

export function parseLoadBankArgs(argv: readonly string[]): LoadBankArgs {
  if (argv.length === 0 || argv.includes('--help') || argv.includes('-h')) {
    return { kind: 'usage' };
  }
  const unknown = argv.find((argument) => argument.startsWith('-') && argument !== '--apply');
  if (unknown) {
    return { kind: 'error', message: `Opção desconhecida: ${unknown}.` };
  }
  const files = argv.filter((argument) => !argument.startsWith('-'));
  if (files.length !== 1) {
    return { kind: 'error', message: 'Informe exatamente um arquivo.' };
  }
  return { kind: 'run', file: files[0], apply: argv.includes('--apply') };
}

export function formatLoadBankReport(report: LoadQuestionBankReport): string[] {
  const lines = [
    report.applied ? 'Modo: APLICADO (as questões aceitas foram gravadas)' : 'Modo: DRY-RUN (nada foi gravado)',
    `Questões no arquivo: ${report.total}`,
    `Aceitas: ${report.accepted} (novas: ${report.created}, atualizadas: ${report.updated}, sem mudança: ${report.unchanged})`,
    `Rejeitadas: ${report.rejected.length}`,
  ];
  for (const rejected of report.rejected) {
    const id = rejected.questionId ? ` (${rejected.questionId})` : '';
    lines.push(`  - questão ${rejected.position}${id} [${rejected.code}] ${rejected.message}`);
  }
  if (!report.applied) {
    lines.push('Nada foi gravado. Revise o relatório e rode de novo com --apply para gravar as questões aceitas.');
  }
  return lines;
}

/** Roda a carga. Devolve o código de saída: 0 tudo aceito, 1 houve rejeitadas, 2 erro de uso ou de arquivo. */
export async function runLoadBank(argv: readonly string[], loader: BankLoader, io: LoadBankIo): Promise<number> {
  const args = parseLoadBankArgs(argv);
  if (args.kind === 'usage') {
    const target = argv.length === 0 ? io.err : io.out;
    LOAD_BANK_USAGE.forEach((line) => target(line));
    return argv.length === 0 ? 2 : 0;
  }
  if (args.kind === 'error') {
    io.err(args.message);
    LOAD_BANK_USAGE.forEach((line) => io.err(line));
    return 2;
  }

  let content: string;
  try {
    content = await io.readFile(args.file);
  } catch (error) {
    io.err(`Não foi possível ler "${args.file}": ${error instanceof Error ? error.message : String(error)}`);
    return 2;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(content);
  } catch (error) {
    io.err(`"${args.file}" não é um JSON válido: ${error instanceof Error ? error.message : String(error)}`);
    return 2;
  }
  const questions = typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed) ? (parsed as { questions?: unknown }).questions : undefined;
  if (!Array.isArray(questions)) {
    io.err('O arquivo precisa ser um JSON no formato { "questions": [ ... ] }.');
    return 2;
  }

  const report = await loader.execute({ questions, apply: args.apply });
  formatLoadBankReport(report).forEach((line) => io.out(line));
  return report.rejected.length > 0 ? 1 : 0;
}
