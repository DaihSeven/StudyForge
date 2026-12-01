import type { BankQuestion, QuestionBank } from '@studyforge/quiz/application';
import type { DrawCandidate } from '@studyforge/quiz/domain';

/**
 * Banco geral em memória, SÓ PARA TESTES (da api e da infra): nenhum módulo o liga por padrão. O banco de verdade é o `PrismaQuestionBank`.
 * Guarda e devolve cópias, como um banco real: editar o objeto que voltou não muda o que está guardado.
 */
export class InMemoryQuestionBank implements QuestionBank {
  private readonly items = new Map<string, BankQuestion>();

  constructor(questions: readonly BankQuestion[] = []) {
    questions.forEach((question) => this.items.set(question.props.id, structuredClone(question)));
  }

  get size(): number {
    return this.items.size;
  }

  async listApprovedCandidates(certificationCode: string, guideVersion: string): Promise<readonly DrawCandidate[]> {
    return [...this.items.values()]
      .filter((question) => question.props.certificationCode === certificationCode && question.guideVersion === guideVersion)
      .map((question) => ({ id: question.props.id, domainId: question.props.domainId }));
  }

  async findByIds(ids: readonly string[]): Promise<readonly BankQuestion[]> {
    return ids.flatMap((id) => (this.items.has(id) ? [structuredClone(this.items.get(id) as BankQuestion)] : []));
  }

  async saveMany(questions: readonly BankQuestion[]): Promise<void> {
    questions.forEach((question) => this.items.set(question.props.id, structuredClone(question)));
  }
}
