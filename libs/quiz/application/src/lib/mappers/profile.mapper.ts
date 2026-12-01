import type { ExamProfile } from '@studyforge/quiz/domain';
import type { ExamProfile as ExamProfileDto } from '@studyforge/shared/contracts';

/** Perfil do domínio -> contrato. Copia tudo; não decide nada. A pontuação oficial só vai quando o guia a trouxe. */
export function toProfileDto(profile: ExamProfile): ExamProfileDto {
  const { props } = profile;
  return {
    certification: { ...props.certification },
    guideVersion: props.guideVersion,
    totalQuestions: props.totalQuestions,
    examSizes: [...props.examSizes],
    domains: props.domains.map((domain) => ({ id: domain.id, name: domain.name, description: domain.description, weightPercent: domain.weightPercent })),
    questionTypes: props.questionTypes.map((format) => ({ alternatives: format.alternatives, correct: format.correct })),
    durationMinutes: props.durationMinutes,
    passingScorePercent: props.passingScorePercent,
    ...(props.officialPassingScore === undefined ? {} : { officialPassingScore: props.officialPassingScore }),
  };
}
