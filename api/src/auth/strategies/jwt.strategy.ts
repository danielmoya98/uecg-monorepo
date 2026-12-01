// jwt.strategy.ts
import { Strategy, ExtractJwt } from 'passport-jwt';
import { PassportStrategy } from '@nestjs/passport';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { Request } from 'express';
import { ConfigService } from '@nestjs/config'; // 🔥 Usar ConfigService
import { Inject } from '@nestjs/common';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import type { Cache } from 'cache-manager';
import { PrismaService } from '../../prisma/prisma.service';

// Un token de acceso solo vale mientras su sesión exista y el usuario siga ACTIVO.
// Se cachea 30 s para no consultar la BD en cada petición.
const SESSION_CHECK_TTL_MS = 30_000;

// Los permisos se leen del rol vigente, no del token: un cambio en la matriz
// de permisos rige en la siguiente petición. RolesService borra esta clave al
// guardar; el TTL es solo un respaldo.
const ROLE_PERMISSIONS_TTL_MS = 60_000;
export const rolePermissionsCacheKey = (roleName: string) => `auth:role-perms:${roleName}`;

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    private configService: ConfigService,
    private readonly prisma: PrismaService,
    @Inject(CACHE_MANAGER) private readonly cache: Cache,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromExtractors([
        ExtractJwt.fromAuthHeaderAsBearerToken(),
        (req: Request) => req?.cookies?.['uecg_access_token'] || null,
      ]),
      ignoreExpiration: false,
      secretOrKey: configService.getOrThrow<string>('JWT_SECRET'),
    });
  }

  async validate(payload: any) {
    if (!payload.sub) {
      throw new UnauthorizedException('Token inválido');
    }

    // Reject refresh tokens (or any non-access token) from being used as API credentials
    if (payload.type !== 'access') {
      throw new UnauthorizedException('Tipo de token inválido');
    }

    if (payload.sessionId) {
      await this.assertSessionAlive(payload.sessionId, payload.sub);
    }

    return {
      userId: payload.sub,
      email: payload.email,
      role: payload.roleName,
      permissions: await this.livePermissions(payload.roleName, payload.permissions || []),
      sessionId: payload.sessionId || null,
    };
  }

  /** Permisos actuales del rol; si no se pueden leer, los del token. */
  private async livePermissions(roleName: string | undefined, fromToken: string[]): Promise<string[]> {
    if (!roleName) return fromToken;
    const key = rolePermissionsCacheKey(roleName);
    try {
      const cached = await this.cache.get<string[]>(key);
      if (cached) return cached;
    } catch {
      // Si la caché falla, se consulta la BD.
    }
    try {
      const role = await this.prisma.role.findUnique({
        where: { name: roleName },
        select: { permissions: { select: { permission: { select: { action: true, subject: true } } } } },
      });
      if (!role) return fromToken;
      const permissions = role.permissions.map((rp) => `${rp.permission.action}:${rp.permission.subject}`);
      try {
        await this.cache.set(key, permissions, ROLE_PERMISSIONS_TTL_MS);
      } catch {
        // no crítico
      }
      return permissions;
    } catch {
      return fromToken;
    }
  }
  private async assertSessionAlive(sessionId: string, userId: string) {
    const key = `auth:session-alive:${sessionId}`;
    try {
      if (await this.cache.get(key)) return;
    } catch {
      // Si la caché falla, se valida directo contra la BD.
    }

    const session = await this.prisma.userSession.findUnique({
      where: { id: sessionId },
      select: { userId: true, user: { select: { status: true } } },
    });

    if (!session || session.userId !== userId || session.user.status !== 'ACTIVE') {
      throw new UnauthorizedException('Sesión no válida o cerrada');
    }

    try {
      await this.cache.set(key, true, SESSION_CHECK_TTL_MS);
    } catch {
      // no crítico
    }
  }
}
