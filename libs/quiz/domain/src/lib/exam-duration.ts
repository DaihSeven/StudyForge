import { err, ok, type Result } from '@studyforge/shared/domain';
import { InvalidExamError } from './invalid-exam.error';

/**
 * Tempo do modo prova, em MINUTOS, proporcional ao tamanho do simulado e arredondado para cima:
 * ceil(tempo do perfil x tamanho do simulado / total de questões da prova real).
 * Usa BigInt (sem literais `1n`, por causa do target do tsconfig): sem erro de ponto flutuante, mesmo com números grandes.
 */
export function examDurationMinutes(profileDurationMinutes: number, examSize: number, totalQuestions: number): Result<number, InvalidExamError> {
  const positive = (value: number) => Number.isInteger(value) && value >= 1;
  if (!positive(profileDurationMinutes) || !positive(examSize) || !positive(totalQuestions) || examSize > totalQuestions) {
    return err(
      new InvalidExamError('INVALID_DURATION_INPUT', 'Duration needs positive integers, with exam size not above the exam total.', {
        profileDurationMinutes,
        examSize,
        totalQuestions,
      }),
    );
  }
  const total = BigInt(totalQuestions);
  const minutes = (BigInt(profileDurationMinutes) * BigInt(examSize) + total - BigInt(1)) / total;
  return ok(Number(minutes));
}
