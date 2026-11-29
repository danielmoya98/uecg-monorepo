import { Logger } from '@nestjs/common';
import { CorsOptions } from '@nestjs/common/interfaces/external/cors-options.interface';

const logger = new Logger('CORS');

/**
 * Ejecución local: el web-admin también se abre desde otros equipos de la red
 * (http://192.168.x.x:5173). Solo se aceptan direcciones privadas (RFC 1918).
 * Para desactivarlo: CORS_ALLOW_LAN=false.
 */
const LAN_ORIGIN =
  /^https?:\/\/(localhost|127\.0\.0\.1|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3})(:\d{1,5})?$/;

export const isLanOrigin = (origin: string): boolean =>
  process.env.CORS_ALLOW_LAN !== 'false' && LAN_ORIGIN.test(origin);

export const getCorsConfig = (): CorsOptions => {
  const envOrigins = process.env.FRONTEND_URL
    ? process.env.FRONTEND_URL.split(',')
        .map((origin) => origin.trim().replace(/\/+$/, ''))
        .filter(Boolean)
    : [];

  // Siempre permitimos localhost para desarrollo
  const allowedOrigins = [
    'http://localhost:3000',
    'http://localhost:3001',
    'http://localhost:5173',
    ...envOrigins,
  ];

  return {
    origin: (origin, callback) => {
      const cleanOrigin = origin ? origin.trim().replace(/\/+$/, '') : null;

      // Permitimos peticiones sin origin (Postman, Móviles) o las que estén en la lista
      if (!cleanOrigin || allowedOrigins.includes(cleanOrigin) || isLanOrigin(cleanOrigin)) {
        callback(null, true);
      } else {
        logger.warn(`Bloqueado por CORS: ${origin} (Permitidos: ${allowedOrigins.join(', ')})`);
        // Sin cabeceras CORS el navegador bloquea la respuesta; no es un error del servidor (antes: 500).
        callback(null, false);
      }
    },
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS',
    credentials: true,
    // El panel lee el nombre del archivo de las descargas (p. ej. «_Invierno» en los PDF de horarios).
    exposedHeaders: ['Content-Disposition'],
  };
};
