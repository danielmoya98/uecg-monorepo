// La plataforma corre en un PC de Bolivia, pero la hora no debe depender de la
// configuración de Windows: reglas de asistencia, cron y horarios usan la hora local.
process.env.TZ = process.env.TZ || 'America/La_Paz';

import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe, VersioningType, Logger } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';

import { ResponseInterceptor } from './common/interceptors/response.interceptor';
import { AllExceptionsFilter } from './common/filters/http-exception.filter';
import { getCorsConfig } from './common/configs/cors.config';
import { parseTrustProxy } from './common/configs/trust-proxy.config';
import { AppValidationException } from './common/exceptions/app-validation.exception';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const logger = new Logger('Bootstrap');

  // Ejecución local: sin proxy delante. Confiar en X-Forwarded-For permitiría a
  // cualquiera de la red inventar su IP (y saltarse el límite de intentos de login).
  // Solo si se publica detrás de un proxy real: TRUST_PROXY=1.
  const trustProxy = parseTrustProxy(process.env.TRUST_PROXY);
  if (trustProxy !== undefined) {
    app.getHttpAdapter().getInstance().set('trust proxy', trustProxy);
  }

  // Middleware base
  app.use(cookieParser());
  app.use(helmet());
  app.enableCors(getCorsConfig());

  // Estandarización de API
  app.setGlobalPrefix('api');
  app.enableVersioning({
    type: VersioningType.URI,
    defaultVersion: '1',
  });

  // Filtros e Interceptores Globales
  app.useGlobalInterceptors(new ResponseInterceptor());
  app.useGlobalFilters(new AllExceptionsFilter());
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      exceptionFactory: (errors) => new AppValidationException(errors),
    }),
  );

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
