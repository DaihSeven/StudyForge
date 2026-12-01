import { Module } from '@nestjs/common';
import { CertificationInfraModule } from '@studyforge/quiz/infra';
import { CertificationsController } from './certifications.controller';

/** Expõe a lista de certificações e o perfil de cada uma. Os guias são lidos, validados e carregados na subida: guia inválido impede a API de subir. */
@Module({
  imports: [CertificationInfraModule],
  controllers: [CertificationsController],
})
export class CertificationsModule {}
