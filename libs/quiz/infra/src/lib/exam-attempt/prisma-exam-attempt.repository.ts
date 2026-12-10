import { Injectable } from '@nestjs/common';
import { AttemptAlreadyFinishedError, type ExamAttemptRepository } from '@studyforge/quiz/application';
import type { ExamAttempt } from '@studyforge/quiz/domain';
import type { EntityId } from '@studyforge/shared/domain';
import { PrismaService } from '@studyforge/shared/prisma';
import { isDeepStrictEqual } from 'node:util';
import { fromRecord, toRecord, type ExamAttemptRecord } from './exam-attempt-record.mapper';

const UNIQUE_VIOLATION = 'P2002';
const isUniqueViolation = (error: unknown): boolean => typeof error === 'object' && error !== null && (error as { code?: unknown }).code === UNIQUE_VIOLATION;

/**
 * Tentativas em PostgreSQL (tabela `exam_attempts`). Os tipos gerados pelo Prisma não saem daqui: a application só vê `ExamAttempt`.
 * O perfil e as questões ficam como JSON da própria tentativa, sem FK para o banco geral (REGRAS_DO_PRODUTO, seção 8).
 * Tentativa finalizada não é mais alterada: a escrita só acontece `WHERE finishedAt IS NULL` (REGRAS_DO_PRODUTO, seção 10).
 */
@Injectable()
export class PrismaExamAttemptRepository implements ExamAttemptRepository {
  constructor(private readonly prisma: PrismaService) {}

  async save(attempt: ExamAttempt): Promise<void> {
    const { id, ...fields } = toRecord(attempt);
    // Um único comando condicional: nunca sobrescreve uma tentativa já finalizada, mesmo com requisições concorrentes.
    const updated = await this.prisma.examAttemptRecord.updateMany({ where: { id, finishedAt: null }, data: fields as never });
    if (updated.count === 1) {
      return;
    }
    const stored = await this.prisma.examAttemptRecord.findUnique({ where: { id } });
    if (!stored) {
      try {
        await this.prisma.examAttemptRecord.create({ data: { id, ...fields } as never });
        return;
      } catch (error) {
        if (!isUniqueViolation(error)) {
          throw error;
        }
        // Outra requisição criou a linha entre a leitura e a criação: tenta de novo como atualização.
        return this.save(attempt);
      }
    }
    // A linha existe e já está finalizada: só o mesmo estado é aceito (idempotente); qualquer outro é recusado.
    // Compara as linhas (JSON puro), não os objetos: `undefined` opcional do perfil some no JSON e não pode contar como diferença.
    if (attempt.isFinished && isDeepStrictEqual(toRecord(fromRecord(stored as ExamAttemptRecord)), toRecord(attempt))) {
      return;
    }
    throw new AttemptAlreadyFinishedError(id);
  }

  async findById(id: EntityId): Promise<ExamAttempt | null> {
    const row = await this.prisma.examAttemptRecord.findUnique({ where: { id: id.value } });
    return row ? fromRecord(row as ExamAttemptRecord) : null;
  }

  async listByStudent(studentId: string): Promise<readonly ExamAttempt[]> {
    const rows = await this.prisma.examAttemptRecord.findMany({ where: { studentId }, orderBy: { startedAt: 'asc' } });
    return rows.map((row) => fromRecord(row as ExamAttemptRecord));
  }

  async deleteByStudent(studentId: string): Promise<number> {
    const { count } = await this.prisma.examAttemptRecord.deleteMany({ where: { studentId } });
    return count;
  }
}
