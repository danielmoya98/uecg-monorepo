import type { INestApplication } from "@nestjs/common";
import { ValidationPipe, VersioningType } from "@nestjs/common";
import helmet from "helmet";
import cookieParser from "cookie-parser";

import { ResponseInterceptor } from "./common/interceptors/response.interceptor";
import { AllExceptionsFilter } from "./common/filters/http-exception.filter";
import { getCorsConfig } from "./common/configs/cors.config";
import { parseTrustProxy } from "./common/configs/trust-proxy.config";
import { AppValidationException } from "./common/exceptions/app-validation.exception";

/** Configuración de la API. La comparten el arranque (main.ts) y las certificaciones (scripts/qa). */
export function configureApp(app: INestApplication) {
  // Ejecución local: sin proxy delante. Confiar en X-Forwarded-For permitiría a
  // cualquiera de la red inventar su IP (y saltarse el límite de intentos de login).
  // Solo si se publica detrás de un proxy real: TRUST_PROXY=1.
  const trustProxy = parseTrustProxy(process.env.TRUST_PROXY);
  if (trustProxy !== undefined) {
    app.getHttpAdapter().getInstance().set("trust proxy", trustProxy);
  }

  // Middleware base
  app.use(cookieParser());
  app.use(helmet());
  app.enableCors(getCorsConfig());

  // Estandarización de API
  app.setGlobalPrefix("api");
  app.enableVersioning({
    type: VersioningType.URI,
    defaultVersion: "1",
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
}
