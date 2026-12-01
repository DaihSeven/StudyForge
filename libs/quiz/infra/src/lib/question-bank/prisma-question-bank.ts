import { Injectable } from '@nestjs/common';
import type { BankQuestion, QuestionBank } from '@studyforge/quiz/application';
import type { DrawCandidate } from '@studyforge/quiz/domain';
import { PrismaService } from '@studyforge/shared/prisma';

/** Quantas questões vão em cada transação ao gravar um lote grande. */
const CHUNK_SIZE = 50;

/**
 * Banco geral de questões em PostgreSQL (tabelas `question_bank_questions` e `question_bank_alternatives`). Os tipos gerados pelo Prisma
 * não saem daqui: a application só vê `BankQuestion`. Todo registro do banco é uma questão aprovada (`approvedAt` sempre preenchido).
 */
@Injectable()
export class PrismaQuestionBank implements QuestionBank {
  constructor(private readonly prisma: PrismaService) {}

  async listApprovedCandidates(certificationCode: string, guideVersion: string): Promise<readonly DrawCandidate[]> {
    return this.prisma.questionBankQuestion.findMany({ where: { certificationCode, guideVersion }, select: { id: true, domainId: true } });
  }

  async findByIds(ids: readonly string[]): Promise<readonly BankQuestion[]> {
    if (ids.length === 0) {
      return [];
    }
    const rows = await this.prisma.questionBankQuestion.findMany({ where: { id: { in: [...ids] } }, include: { alternatives: { orderBy: { letter: 'asc' } } } });
    return rows.map((row) => ({
      guideVersion: row.guideVersion,
      props: {
        id: row.id,
        certificationCode: row.certificationCode,
        domainId: row.domainId,
        format: { alternatives: row.alternativesCount, correct: row.correctCount },
        statement: row.statement,
        alternatives: row.alternatives.map((alternative) => ({ letter: alternative.letter, text: alternative.text, isCorrect: alternative.isCorrect })),
        explanation: row.explanation,
      },
    }));
  }

  async saveMany(questions: readonly BankQuestion[]): Promise<void> {
    for (let start = 0; start < questions.length; start += CHUNK_SIZE) {
      const approvedAt = new Date();
      const chunk = questions.slice(start, start + CHUNK_SIZE);
      await this.prisma.$transaction(
        chunk.map(({ props, guideVersion }) => {
          const fields = {
            certificationCode: props.certificationCode,
            domainId: props.domainId,
            guideVersion,
            alternativesCount: props.format.alternatives,
            correctCount: props.format.correct,
            statement: props.statement,
            explanation: props.explanation,
            approvedAt,
          };
          const alternatives = props.alternatives.map((alternative) => ({ letter: alternative.letter, text: alternative.text, isCorrect: alternative.isCorrect }));
          return this.prisma.questionBankQuestion.upsert({
            where: { id: props.id },
            create: { id: props.id, ...fields, alternatives: { create: alternatives } },
            update: { ...fields, alternatives: { deleteMany: {}, create: alternatives } },
          });
        }),
      );
    }
  }
}
