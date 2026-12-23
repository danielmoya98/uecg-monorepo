import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  Logger,
} from '@nestjs/common';

import { Observable, throwError } from 'rxjs';

import { tap, catchError } from 'rxjs/operators';

import { EventEmitter2 } from '@nestjs/event-emitter';

import { JwtService } from '@nestjs/jwt';

import { AuditEvent } from '../interfaces/audit-event.interface';

import { classifyAudit } from '../audit-classifier';

import { changeStore, type ChangeDraft } from '../../prisma/audit-capture';

@Injectable()
export class AuditInterceptor implements NestInterceptor {
  private readonly logger = new Logger('AuditVigilante');

  constructor(
    private readonly eventEmitter: EventEmitter2,
    private readonly jwtService: JwtService,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const ctx = context.switchToHttp();

    const request = ctx.getRequest();

    const response = ctx.getResponse();

    const { method, originalUrl, ip, headers, body } = request;

    const userAgent = headers['user-agent'] || 'Unknown';

    // ======================================================
    // IGNORE SAFE METHODS
    // ======================================================

    if (['GET', 'OPTIONS', 'HEAD'].includes(method)) {
      return next.handle();
    }

    // ======================================================
    // IGNORE INTERNAL ROUTES
    // ======================================================

    // `/live-check`: consultas mientras se escribe en un formulario; no cambian nada.
    const ignoredRoutes = ['/health', '/metrics', '/live-check'];
    // Solo la ruta: con los parámetros, «?x=/health» evitaba el registro.
    const path = String(originalUrl).split('?')[0];

    if (ignoredRoutes.some((route) => path.endsWith(route))) {
      return next.handle();
    }

    // ======================================================
    // SANITIZE PAYLOAD
    // ======================================================

    const sanitizedBody = this.sanitizePayload(body, originalUrl);

    // Modo auditor: lo que la petición cambie en la base queda anotado aquí.
    const store = { changes: [] as ChangeDraft[] };

    const handled = new Observable<any>((subscriber) =>
      changeStore.run(store, () => next.handle().subscribe(subscriber)),
    );

    return handled.pipe(
      tap((result) => {
        this.dispatchLogEvent({
          req: request,

          result,

          statusCode: response.statusCode,

          method,

          route: originalUrl,

          ip,

          userAgent,

          payload: sanitizedBody,

          changes: store.changes,
        });
      }),

      catchError((err) => {
        const statusCode = err.status || 500;

        this.dispatchLogEvent({
          req: request,

          statusCode,

          method,

          route: originalUrl,

          ip,

          userAgent,

          payload: sanitizedBody,

          errorMsg: err.message,

          changes: store.changes,
        });

        return throwError(() => err);
      }),
    );
  }

  // ======================================================
  // DISPATCH EVENT
  // ======================================================

  private dispatchLogEvent({
    req,
    statusCode,
    method,
    route,
    ip,
    userAgent,
    payload,
    errorMsg,
    result,
    changes = [],
  }: {
    req: any;

    result?: any;

    statusCode: number;

    method: string;

    route: string;

    ip: string;

    userAgent: string;

    payload?: any;

    errorMsg?: string;

    changes?: ChangeDraft[];
  }) {
    const classification = classifyAudit(method, route);

    // Ruido (renovación de token, marcar leído...): no se registra salvo que falle
    // o que haya cambiado un dato importante.
    if (classification.skip && statusCode < 400 && changes.length === 0) return;

    const actor = this.resolveActor(req, result, payload);

    const event: AuditEvent = {
      userId: actor.userId,

      category: classification.category,

      action: classification.action,

      description: classification.description,

      actorRole: actor.role,

      actorLabel: actor.label,

      method,

      route,

      statusCode,

      ipAddress: ip,

      userAgent,

      payload,

      errorMsg,

      changes,

      timestamp: new Date(),
    };

    this.eventEmitter.emit('system.audit.log', event);
  }

  // ======================================================
  // ACTOR: quién ejecutó la acción
  // ======================================================

  private resolveActor(req: any, result: any, payload: any) {
    // 1. Rutas protegidas: el guardián JWT ya identificó al usuario.
    if (req.user?.userId) {
      return {
        userId: req.user.userId as string,
        role: (req.user.role as string) || null,
        label: (req.user.email as string) || null,
      };
    }

    // 2. Login / login por QR: el actor es el usuario de la respuesta.
    const loggedUser = result?.user ?? result?.data?.user;
    if (loggedUser?.id) {
      return {
        userId: loggedUser.id as string,
        role: (loggedUser.role as string) || null,
        label: (loggedUser.fullName as string) || (loggedUser.email as string) || null,
      };
    }

    // 3. Rutas con token propio (logout, refresh...): se lee el token de la cookie.
    const token =
      req.cookies?.['uecg_access_token'] ||
      req.cookies?.['uecg_refresh_token'] ||
      (typeof req.headers?.authorization === 'string'
        ? req.headers.authorization.replace(/^Bearer\s+/i, '')
        : null);

    if (token) {
      try {
        const decoded: any = this.jwtService.verify(token, {
          ignoreExpiration: true,
        });
        if (decoded?.sub) {
          return {
            userId: decoded.sub as string,
            role: (decoded.roleName as string) || null,
            label: (decoded.email as string) || null,
          };
        }
      } catch {
        // token inválido: se sigue como anónimo
      }
    }

    // 4. Anónimo (ej. intento de login fallido): se conserva el identificador usado.
    const attempted =
      typeof payload?.email === 'string'
        ? payload.email
        : typeof payload?.ci === 'string'
          ? 'CI ingresado'
          : null;

    return { userId: null, role: null, label: attempted };
  }

  // ======================================================
  // PAYLOAD SANITIZATION
  // ======================================================

  private sanitizePayload(body: any, route: string): any {
    if (!body) return null;

    const clone = {
      ...body,
    };

    const sensitiveKeys = [
      'password',
      'token',
      'accessToken',
      'refreshToken',
      'jwt',
      'secret',
      'pin',
      'qrToken',
      'authorization',
      'cookie',
      'smtp',
      // Privadas entre el autor, el asesor y Dirección: la auditoría no guarda qué dicen.
      ...(route.includes('/student-observations/') ? ['kind', 'text'] : []),
      // Lo que escribe el estudiante y lo que le comenta su docente queda entre ellos y la familia.
      ...(route.includes('/homework/') ? ['text', 'feedback'] : []),
      // Se guarda cifrado: que la auditoría no lo deje a la vista.
      ...(route.includes('/visitors') ? ['ci'] : []),
      // Encuesta anónima: ni siquiera un intento fallido deja ver qué eligió.
      ...(route.includes('/surveys/') ? ['optionId'] : []),
    ];

    for (const key of Object.keys(clone)) {
      if (sensitiveKeys.includes(key)) {
        clone[key] = '[REDACTED]';
      }
    }

    return clone;
  }
}
