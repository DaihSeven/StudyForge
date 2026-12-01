import { Controller, Get, HttpException, HttpStatus, Param } from '@nestjs/common';
import { GetCertificationProfileUseCase, ListCertificationsUseCase } from '@studyforge/quiz/application';

/**
 * Só leitura. O guia é escolhido pelo roteador (em memória) a partir do código; o código da URL é só uma chave de busca e nunca forma
 * caminho de arquivo. Quem altera guias é o admin, por Markdown no repositório (REGRAS_DO_PRODUTO, seção 3).
 */
@Controller('certifications')
export class CertificationsController {
  constructor(
    private readonly list: ListCertificationsUseCase,
    private readonly getProfile: GetCertificationProfileUseCase,
  ) {}

  @Get()
  listCertifications() {
    return this.list.execute();
  }

  @Get(':code')
  profile(@Param('code') code: string) {
    const result = this.getProfile.execute({ code });
    if (result.isErr()) {
      const status = result.error.code === 'CERTIFICATION_NOT_FOUND' ? HttpStatus.NOT_FOUND : HttpStatus.BAD_REQUEST;
      throw new HttpException({ code: result.error.code, message: result.error.message }, status);
    }
    return result.value;
  }
}
