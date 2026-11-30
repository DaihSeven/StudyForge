/**
 * This is not a production server yet!
 * This is only a minimal backend to get started.
 */

import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app/app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const globalPrefix = 'api';
  app.setGlobalPrefix(globalPrefix);
  const port = process.env.PORT || 3000;
  await app.listen(port);
  Logger.log(`🚀 Application is running on: http://localhost:${port}/${globalPrefix}`);
  Logger.warn('Simulado sem autenticação até o Marco 3.2: o aluno é o DEMO_STUDENT_ID do servidor; não expor a API publicamente.');
  if (!process.env['DEMO_STUDENT_ID']?.trim()) {
    Logger.warn('DEMO_STUDENT_ID não está definido: as rotas /api/exam-attempts respondem 503 até ele ser configurado no servidor.');
  }
}

bootstrap();
