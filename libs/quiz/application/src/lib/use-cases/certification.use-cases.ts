import { Inject, Injectable } from '@nestjs/common';
import type { GuideRouter, InvalidExamError } from '@studyforge/quiz/domain';
import type { CertificationSummary, ExamProfile as ExamProfileDto } from '@studyforge/shared/contracts';
import { err, ok, type Result } from '@studyforge/shared/domain';
import { toProfileDto } from '../mappers/profile.mapper';

export const GUIDE_ROUTER_TOKEN = Symbol('GuideRouter');

/** Lista as certificações que têm guia carregado, em ordem estável pelo código. */
@Injectable()
export class ListCertificationsUseCase {
  constructor(@Inject(GUIDE_ROUTER_TOKEN) private readonly router: GuideRouter) {}

  execute(): readonly CertificationSummary[] {
    return this.router.list().map(({ props }) => ({ code: props.certification.code, provider: props.certification.provider, name: props.certification.name, guideVersion: props.guideVersion }));
  }
}

/** O perfil da prova (com a descrição de cada domínio) do guia da certificação, escolhido pelo roteador. */
@Injectable()
export class GetCertificationProfileUseCase {
  constructor(@Inject(GUIDE_ROUTER_TOKEN) private readonly router: GuideRouter) {}

  execute(command: { readonly code: string }): Result<ExamProfileDto, InvalidExamError> {
    const found = this.router.find(command.code);
    return found.isErr() ? err(found.error) : ok(toProfileDto(found.value));
  }
}
