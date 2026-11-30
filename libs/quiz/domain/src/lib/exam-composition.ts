import { err, ok, type Result } from '@studyforge/shared/domain';
import type { ExamProfile } from './exam-profile';
import type { ExamQuestion } from './exam-question';
import { computeDomainQuotas, type DomainQuota } from './exam-quotas';
import { InvalidExamError } from './invalid-exam.error';

/** Simulado geral (sorteado, tamanho do perfil, cotas por peso) ou do mentor (fixo, até o total da prova real). */
export type ExamKind = 'GENERAL' | 'MENTOR';

/** Recusa montar o simulado se algum domínio tem menos questões que a cota, dizendo qual e quanto falta. Nunca completa com outro domínio. */
export function checkDomainAvailability(quotas: readonly DomainQuota[], availableByDomain: Readonly<Record<string, number>>): Result<true, InvalidExamError> {
  for (const { domainId, quota } of quotas) {
    const available = availableByDomain[domainId] ?? 0;
    if (available < quota) {
      return err(
        new InvalidExamError('INSUFFICIENT_DOMAIN_QUESTIONS', `Domain "${domainId}" has ${available} question(s) but the quota is ${quota}.`, {
          domainId,
          quota,
          available,
          missing: quota - available,
        }),
      );
    }
  }
  return ok(true);
}

/** Confere o conjunto de questões de um simulado contra o perfil. */
export function checkExamComposition(profile: ExamProfile, questions: readonly ExamQuestion[], kind: ExamKind): Result<readonly ExamQuestion[], InvalidExamError> {
  const size = questions.length;
  if (size === 0) {
    return err(new InvalidExamError('EMPTY_EXAM', 'An exam needs at least one question.'));
  }
  const ids = new Set<string>();
  for (const question of questions) {
    if (ids.has(question.props.id)) {
      return err(new InvalidExamError('DUPLICATE_QUESTION_ID', `Question id "${question.props.id}" is repeated.`, { questionId: question.props.id }));
    }
    ids.add(question.props.id);
  }
  if (size > profile.props.totalQuestions) {
    return err(new InvalidExamError('SIZE_ABOVE_EXAM_TOTAL', `An exam cannot have more than the real exam total (${profile.props.totalQuestions}).`, { size, total: profile.props.totalQuestions }));
  }
  if (kind === 'MENTOR') {
    return ok(questions);
  }
  if (!profile.props.examSizes.includes(size)) {
    return err(new InvalidExamError('SIZE_NOT_OFFERED', `Size ${size} is not offered by this exam (${profile.props.examSizes.join(', ')}).`, { size }));
  }
  const quotas = computeDomainQuotas(profile.props.domains.map((domain) => ({ id: domain.id, weightPercent: domain.weightPercent })), size);
  if (quotas.isErr()) {
    return err(quotas.error);
  }
  for (const { domainId, quota } of quotas.value) {
    const count = questions.filter((question) => question.props.domainId === domainId).length;
    if (count !== quota) {
      return err(new InvalidExamError('DOMAIN_QUOTA_MISMATCH', `Domain "${domainId}" has ${count} question(s), the quota is ${quota}.`, { domainId, quota, count }));
    }
  }
  return ok(questions);
}
