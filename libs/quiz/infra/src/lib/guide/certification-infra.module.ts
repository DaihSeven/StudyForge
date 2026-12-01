import { Logger, Module } from '@nestjs/common';
import {
  GetCertificationProfileUseCase,
  GUIDE_ROUTER_TOKEN,
  GUIDE_SOURCE_TOKEN,
  ListCertificationsUseCase,
  LoadGuidesUseCase,
  type GuideSource,
} from '@studyforge/quiz/application';
import { join } from 'node:path';
import { FileSystemGuideSource } from './file-system-guide.source';

export const GUIDES_DIR_TOKEN = Symbol('GuidesDir');

/**
 * Pasta dos guias em tempo de execução: `GUIDES_DIR` se definida; senão `guias/` ao lado do código da API
 * (o build copia `docs/certificacoes/*.md` para lá). Em produção NÃO se lê `docs/` pelo caminho do repositório.
 */
export function resolveGuidesDir(env: Readonly<Record<string, string | undefined>>, baseDirectory: string): string {
  const configured = env['GUIDES_DIR']?.trim();
  return configured ? configured : join(baseDirectory, 'guias');
}

/**
 * Wiring dos guias: lê, valida e monta o roteador UMA VEZ na subida. Guia inválido (ou pasta ilegível) faz a criação do módulo falhar,
 * e com ela a API não sobe. Pasta sem nenhum guia sobe com aviso (ainda não há guia entregue).
 */
@Module({
  providers: [
    { provide: GUIDES_DIR_TOKEN, useFactory: () => resolveGuidesDir(process.env, __dirname) },
    { provide: GUIDE_SOURCE_TOKEN, useFactory: (directory: string): GuideSource => new FileSystemGuideSource(directory), inject: [GUIDES_DIR_TOKEN] },
    LoadGuidesUseCase,
    {
      provide: GUIDE_ROUTER_TOKEN,
      useFactory: async (load: LoadGuidesUseCase, directory: string) => {
        const router = (await load.execute()).getOrThrow();
        const logger = new Logger('Guias');
        if (router.size === 0) {
          logger.warn(`Nenhum guia de certificação encontrado em "${directory}": GET /api/certifications responde vazio.`);
        } else {
          logger.log(`${router.size} guia(s) de certificação carregado(s) de "${directory}".`);
        }
        return router;
      },
      inject: [LoadGuidesUseCase, GUIDES_DIR_TOKEN],
    },
    ListCertificationsUseCase,
    GetCertificationProfileUseCase,
  ],
  exports: [GUIDE_ROUTER_TOKEN, ListCertificationsUseCase, GetCertificationProfileUseCase],
})
export class CertificationInfraModule {}
