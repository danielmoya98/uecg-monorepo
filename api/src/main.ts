// La plataforma corre en un PC de Bolivia, pero la hora no debe depender de la
// configuración de Windows: reglas de asistencia, cron y horarios usan la hora local.
process.env.TZ = process.env.TZ || 'America/La_Paz';

import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { configureApp } from './app.setup';
import { ConsoleLogger, Logger } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    // Publicada, cada línea del log es un JSON: se puede filtrar en el panel de Render.
    ...(process.env.NODE_ENV === 'production' && { logger: new ConsoleLogger({ json: true }) }),
  });
  const logger = new Logger('Bootstrap');

  configureApp(app);

  // Documentación (Swagger)
  if (process.env.NODE_ENV !== 'production') {
    const config = new DocumentBuilder()
      .setTitle('UECG Core API')
      .setDescription('Motor de datos estandarizado para el Sistema RUE/SIE')
      .setVersion('1.0.0')
      .addCookieAuth('uecg_access_token')
      .build();

    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('api/docs', app, document, {
      customSiteTitle: 'UECG API Docs',
    });
  }

  const port = process.env.PORT || 4000;
  await app.listen(port, '0.0.0.0');

  logger.log(`🚀 UECG API corriendo en: http://0.0.0.0:${port}/api/v1`);
}
bootstrap();
