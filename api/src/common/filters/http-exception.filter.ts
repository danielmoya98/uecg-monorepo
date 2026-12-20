import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { randomBytes } from 'crypto';
import { Response, Request } from 'express';
import { AppException } from '../exceptions/app.exception';

/**
 * Mensaje por estado HTTP cuando la excepción no trae uno pensado para el usuario
 * (los textos por defecto de NestJS, de guards, pipes o del límite de peticiones).
 */
export const DEFAULT_MESSAGES: Record<number, string> = {
  400: 'La solicitud no es válida. Revisa los datos e intenta de nuevo.',
  401: 'Tu sesión expiró o no es válida. Vuelve a iniciar sesión.',
  403: 'No tienes permiso para realizar esta acción.',
  404: 'No se encontró lo que buscas. Puede que ya no exista.',
  409: 'La operación entra en conflicto con datos ya registrados.',
  413: 'El archivo o el contenido enviado es demasiado grande.',
  429: 'Hiciste demasiados intentos seguidos. Espera un momento y vuelve a intentarlo.',
  500: 'Ocurrió un problema interno. Intenta de nuevo en unos minutos.',
};

/** Textos técnicos o en inglés que nunca deben llegar al usuario. */
const TECHNICAL_MESSAGE =
  /^(unauthorized|forbidden( resource)?|not found|bad request|conflict|internal server error|too many requests|payload too large|file too large|request entity too large|unprocessable entity|service unavailable|method not allowed|http exception)$|throttlerexception|^cannot (get|post|put|patch|delete) |unexpected (token|end of json)|in json at position|validation failed \(|is expected\)?$|prisma|invocation|econnrefused|timeout of \d+ms/i;

export function isTechnicalMessage(message: unknown): boolean {
  return (
    typeof message !== 'string' ||
    !message.trim() ||
    TECHNICAL_MESSAGE.test(message.trim())
  );
}

const defaultMessage = (status: number) =>
  DEFAULT_MESSAGES[status] ??
  (status >= 500 ? DEFAULT_MESSAGES[500] : DEFAULT_MESSAGES[400]);

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    if (host.getType() !== 'http') {
      this.logger.error(
        'Excepción capturada fuera del contexto HTTP:',
        exception,
      );
      return;
    }

    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message: unknown = null;
    let codeStr = 'INTERNAL_SERVER_ERROR';
    let details: any = null;

    if (exception instanceof AppException) {
      status = exception.getStatus();
      const res = exception.getResponse() as any;
      message = res.message || exception.message;
      codeStr = exception.errorCode;
      details = exception.details;
    } else if (exception instanceof HttpException) {
      status = exception.getStatus();
      const res = exception.getResponse() as any;
      message =
        typeof res === 'object' && res !== null
          ? res.message || res.error || exception.message
          : res;
      codeStr =
        typeof res === 'object' && res !== null && res.error
          ? res.error.toUpperCase().replace(/\s+/g, '_')
          : HttpStatus[status] || 'HTTP_ERROR';
      if (status === HttpStatus.TOO_MANY_REQUESTS) codeStr = 'TOO_MANY_REQUESTS';
    }
    // Duck-typing para errores de Prisma (evita depender de sus clases)
    else if (
      exception &&
      typeof exception === 'object' &&
      'code' in exception &&
      typeof (exception as any).code === 'string'
    ) {
      const prismaErr = exception as any;
      switch (prismaErr.code) {
        case 'P2002': // Unique constraint failed
          status = HttpStatus.CONFLICT;
          message = 'Ya existe un registro con esos datos.';
          codeStr = 'CONFLICT';
          break;
        case 'P2003': // Foreign key constraint
          status = HttpStatus.CONFLICT;
          message =
            'No se puede eliminar o modificar porque está en uso por otras partes del sistema.';
          codeStr = 'FOREIGN_KEY_VIOLATION';
          break;
        case 'P2025': // Record not found
          status = HttpStatus.NOT_FOUND;
          message = 'El registro solicitado no existe o ya fue eliminado.';
          codeStr = 'NOT_FOUND';
          break;
        default:
          // El código de Prisma queda solo en el log y en `code`.
          codeStr = `DATABASE_ERROR_${prismaErr.code}`;
      }
    }
    // Cualquier otro Error es un fallo interno: su texto es técnico y no se envía.

    if (Array.isArray(message)) message = message[0];
    if (isTechnicalMessage(message)) message = defaultMessage(status);

    // Los 5xx llevan una referencia corta para que soporte la ubique en el log.
    const requestId =
      (request.headers['x-request-id'] as string | undefined) || null;
    const reference =
      status >= 500
        ? (requestId ?? randomBytes(3).toString('hex').toUpperCase())
        : null;

    if (status >= 500) {
      this.logger.error(
        `[${request.method}] ${request.url} - Status: ${status} - Ref: ${reference}`,
        exception instanceof Error ? exception.stack : String(exception),
      );
    } else {
      this.logger.warn(
        `[${request.method}] ${request.url} - Status: ${status} - Code: ${codeStr} - Message: ${message as string}${requestId ? ` - RequestId: ${requestId}` : ''}`,
      );
    }

    response.status(status).json({
      success: false,
      error: {
        code: codeStr,
        message,
        ...(details ? { details } : {}),
        ...(reference ? { reference } : {}),
      },
      meta: {
        timestamp: new Date().toISOString(),
        path: request.url,
        ...(requestId ? { requestId } : {}),
      },
    });
  }
}
