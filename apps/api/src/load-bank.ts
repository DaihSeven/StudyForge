/**
 * CLI de carga do banco geral (admin): `node dist/apps/api/load-bank.js <arquivo.json> [--apply]`. Sobe só o contexto de injeção (guias + Prisma),
 * sem servidor HTTP. A lógica fica em quiz/application (LoadQuestionBank) e em quiz/infra (runLoadBank); aqui só se liga tudo.
 */
import type { INestApplicationContext } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { LoadQuestionBankUseCase, type LoadQuestionBankCommand } from '@studyforge/quiz/application';
import { QuestionBankInfraModule, runLoadBank } from '@studyforge/quiz/infra';
import { readFile } from 'node:fs/promises';

async function main(): Promise<number> {
  // O contexto (guias + conexão com o banco) só sobe quando há o que carregar: --help e erros de uso/arquivo não tocam no banco.
  let app: INestApplicationContext | undefined;
  const loader = {
    execute: async (command: LoadQuestionBankCommand) => {
      app ??= await NestFactory.createApplicationContext(QuestionBankInfraModule, { logger: ['error', 'warn'] });
      return app.get(LoadQuestionBankUseCase).execute(command);
    },
  };
  try {
    return await runLoadBank(process.argv.slice(2), loader, {
      readFile: (path) => readFile(path, 'utf8'),
      out: (line) => console.log(line),
      err: (line) => console.error(line),
    });
  } finally {
    await app?.close();
  }
}

main().then(
  (code) => process.exit(code),
  (error: unknown) => {
    console.error(`Falha na carga: ${error instanceof Error ? error.message : String(error)}`);
    process.exit(2);
  },
);
