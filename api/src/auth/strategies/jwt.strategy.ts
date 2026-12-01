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
// Se consulta en cada petición (una lectura por clave primaria): cerrar sesión,
// revocarla o desactivar la cuenta corta el acceso en la petición siguiente,
// sin depender de que cada camino que borra sesiones limpie una caché.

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

    // Rol vigente del usuario (no el del token): un cambio de rol rige en la
    // petición siguiente, sin esperar a que se renueve la sesión.
    const roleName = payload.sessionId
      ? await this.assertSessionAlive(payload.sessionId, payload.sub)
      : payload.roleName;
    // Con otro rol, los permisos del token ya no sirven de respaldo.
    const fallback = roleName === payload.roleName ? payload.permissions || [] : [];

    return {
      userId: payload.sub,
      email: payload.email,
      role: roleName,
      permissions: await this.livePermissions(roleName, fallback),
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
  /** Valida la sesión y devuelve el rol vigente del usuario. */
  private async assertSessionAlive(sessionId: string, userId: string): Promise<string | undefined> {
    const session = await this.prisma.userSession.findUnique({
      where: { id: sessionId },
      select: { userId: true, user: { select: { status: true, role: { select: { name: true } } } } },
    });

    if (!session || session.userId !== userId || session.user.status !== 'ACTIVE') {
      throw new UnauthorizedException('Sesión no válida o cerrada');
    }
    return session.user.role?.name;
  }
}
