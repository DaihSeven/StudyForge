import { Inject, Injectable } from '@nestjs/common';
import { ExamQuestion, type GuideRouter } from '@studyforge/quiz/domain';
import { ExamQuestionSchema } from '@studyforge/shared/contracts';
import { QUESTION_BANK_TOKEN, type BankQuestion, type QuestionBank } from '../ports/question-bank.port';
import { GUIDE_ROUTER_TOKEN } from './certification.use-cases';

export interface LoadQuestionBankCommand {
  /** Itens crus do arquivo de carga, no formato do contrato `ExamQuestion`. */
  readonly questions: readonly unknown[];
  /** `false` (padrão do CLI): só valida e relata. `true`: grava as questões válidas. */
  readonly apply: boolean;
}

export interface RejectedQuestion {
  /** Posição no arquivo, a partir de 1. */
  readonly position: number;
  readonly questionId: string | null;
  readonly code: string;
  readonly message: string;
}

export interface LoadQuestionBankReport {
  readonly applied: boolean;
  readonly total: number;
  readonly accepted: number;
  readonly created: number;
  readonly updated: number;
  readonly unchanged: number;
  readonly rejected: readonly RejectedQuestion[];
}

/** Forma canônica para comparar o que já está no banco com o que o arquivo traz (a ordem das chaves não importa). */
const fingerprint = ({ props, guideVersion }: BankQuestion): string =>
  JSON.stringify([
    props.id,
    props.certificationCode,
    props.domainId,
    props.format.alternatives,
    props.format.correct,
    props.statement,
    props.explanation,
    guideVersion,
    props.alternatives.map((alternative) => [alternative.letter, alternative.text, alternative.isCorrect]),
  ]);

const idOf = (item: unknown): string | null => {
  const id = typeof item === 'object' && item !== null ? (item as { id?: unknown }).id : undefined;
  return typeof id === 'string' && id.trim() !== '' ? id : null;
};

/**
 * Carga do banco geral pelo admin (REGRAS_DO_PRODUTO, seções 7.1 e 8). Cada questão é validada na estrutura (contrato `ExamQuestion`) e contra o
 * perfil do guia da SUA certificação, escolhido pelo roteador (domínio existe, formato do perfil, letras em ordem, explicação). Questões inválidas
 * não impedem as válidas: voltam numa lista de rejeitadas, com posição e motivo. Gravar (`apply`) é a aprovação do admin; sem `apply` nada é gravado.
 * A questão guarda a versão do guia contra a qual foi validada, e o sorteio só usa a versão atual.
 */
@Injectable()
export class LoadQuestionBankUseCase {
  constructor(
    @Inject(GUIDE_ROUTER_TOKEN) private readonly router: GuideRouter,
    @Inject(QUESTION_BANK_TOKEN) private readonly bank: QuestionBank,
  ) {}

  async execute(command: LoadQuestionBankCommand): Promise<LoadQuestionBankReport> {
    const rejected: RejectedQuestion[] = [];
    const accepted: BankQuestion[] = [];
    const seenIds = new Set<string>();

    command.questions.forEach((item, index) => {
      const position = index + 1;
      const reject = (code: string, message: string) => rejected.push({ position, questionId: idOf(item), code, message });

      const parsed = ExamQuestionSchema.safeParse(item);
      if (!parsed.success) {
        reject('INVALID_STRUCTURE', parsed.error.issues.map((issue) => `${issue.path.join('.') || 'item'}: ${issue.message}`).join('; '));
        return;
      }
      const { type, ...fields } = parsed.data;
      if (seenIds.has(fields.id)) {
        reject('DUPLICATE_QUESTION_ID', `Question id "${fields.id}" is repeated in the file.`);
        return;
      }
      const profile = this.router.find(fields.certificationCode);
      if (profile.isErr()) {
        reject(profile.error.code, profile.error.message);
        return;
      }
      const question = ExamQuestion.create({ ...fields, format: type }, profile.value);
      if (question.isErr()) {
        reject(question.error.code, question.error.message);
        return;
      }
      seenIds.add(fields.id);
      accepted.push({ props: question.value.props, guideVersion: profile.value.props.guideVersion });
    });

    const existing = new Map((await this.bank.findByIds(accepted.map((question) => question.props.id))).map((question) => [question.props.id, fingerprint(question)]));
    const toWrite = accepted.filter((question) => existing.get(question.props.id) !== fingerprint(question));
    const created = toWrite.filter((question) => !existing.has(question.props.id)).length;

    if (command.apply && toWrite.length > 0) {
      await this.bank.saveMany(toWrite);
    }
    return {
      applied: command.apply,
      total: command.questions.length,
      accepted: accepted.length,
      created,
      updated: toWrite.length - created,
      unchanged: accepted.length - toWrite.length,
      rejected,
    };
  }
}
