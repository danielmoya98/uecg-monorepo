import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';

export interface SessionMetadata {
  deviceType?: string;
  deviceName?: string;
  ipAddress?: string;
  userAgent?: string;
  sessionId?: string;
  fcmToken?: string;
}

@Injectable()
export class AuthTokenService {
  constructor(
    private jwtService: JwtService,
    private prisma: PrismaService,
  ) {}

  // ======================================================
  // PASSWORD HASHING
  // ======================================================

  async hashPassword(plainText: string): Promise<string> {
    const salt = await bcrypt.genSalt(10);
    return bcrypt.hash(plainText, salt);
  }

  async verifyPassword(plainText: string, hash: string): Promise<boolean> {
    return bcrypt.compare(plainText, hash);
  }

  // ======================================================
  // JWT & MULTI-DEVICE SESSION GENERATION
  // ======================================================

  async generateTokens(
    userId: string,
    email: string,
    roleName: string,
    permissions: string[],
    sessionMetadata?: SessionMetadata,
  ) {
    const sessionId = sessionMetadata?.sessionId || crypto.randomUUID();

    const basePayload = {
      sub: userId,
      email,
      roleName,
      permissions,
      sessionId,
    };

    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(
        {
          ...basePayload,
          type: 'access',
          jti: crypto.randomUUID(),
        },
        { expiresIn: '15m' },
      ),
      this.jwtService.signAsync(
        {
          ...basePayload,
          type: 'refresh',
          jti: crypto.randomUUID(),
        },
        { expiresIn: '7d' },
      ),
    ]);

    const hashedRefreshToken = await this.hashPassword(this.refreshDigest(refreshToken));

    // Si ya existe sessionId (rotación de tokens), actualizamos esa sesión
    if (sessionMetadata?.sessionId) {
      await this.prisma.userSession.update({
        where: { id: sessionMetadata.sessionId },
        data: {
          hashedRefreshToken,
          lastActiveAt: new Date(),
          ipAddress: sessionMetadata.ipAddress,
          userAgent: sessionMetadata.userAgent,
          ...(sessionMetadata.fcmToken ? { fcmToken: sessionMetadata.fcmToken } : {}),
        },
      });
    } else {
      // Limpieza preventiva: mantener un máximo de 10 sesiones concurrentes por usuario
      const activeSessions = await this.prisma.userSession.findMany({
        where: { userId },
        orderBy: { lastActiveAt: 'asc' },
      });

      if (activeSessions.length >= 10) {
        const oldestSessions = activeSessions.slice(0, activeSessions.length - 9);
        await this.prisma.userSession.deleteMany({
          where: { id: { in: oldestSessions.map((s) => s.id) } },
        });
      }

      // Crear nueva sesión multidispositivo
      await this.prisma.userSession.create({
        data: {
          id: sessionId,
          userId,
          hashedRefreshToken,
          deviceType: sessionMetadata?.deviceType || 'UNKNOWN',
          deviceName: sessionMetadata?.deviceName || 'Dispositivo Desconocido',
          ipAddress: sessionMetadata?.ipAddress,
          userAgent: sessionMetadata?.userAgent,
          fcmToken: sessionMetadata?.fcmToken,
        },
      });
    }

    return {
      accessToken,
      refreshToken,
    };
  }

  // ======================================================
  // REFRESH TOKEN VALIDATION & SESSION MATCHING
  // ======================================================

  async validateRefreshToken(refreshToken: string) {
    try {
      const decoded = await this.jwtService.verifyAsync(refreshToken);
      if (decoded.type !== 'refresh') {
        throw new Error('Wrong token type');
      }
      return decoded;
    } catch {
      throw new UnauthorizedException('Refresh token inválido o expirado');
    }
  }

  /**
   * bcrypt solo mira los primeros 72 bytes, y todos los JWT de un usuario empiezan
   * igual (cabecera + "sub"): comparar el token crudo hacía que cualquier refresh
   * token del usuario sirviera para cualquiera de sus sesiones. Se guarda el hash
   * de un SHA-256 del token completo.
   */
  private refreshDigest(refreshToken: string): string {
    return crypto.createHash('sha256').update(refreshToken).digest('hex');
  }

  private async refreshTokenMatches(refreshToken: string, hash: string): Promise<boolean> {
    if (await this.verifyPassword(this.refreshDigest(refreshToken), hash)) return true;
    // Sesiones guardadas con el formato anterior: valen hasta su próxima rotación,
    // que las pasa al formato nuevo. La sesión ya está fijada por el sessionId firmado.
    return this.verifyPassword(refreshToken, hash);
  }

  /** Sesión firmada dentro del token (no verifica la firma: eso lo hace validateRefreshToken). */
  private sessionIdOf(refreshToken: string): string | null {
    const decoded = this.jwtService.decode(refreshToken) as { sessionId?: unknown } | null;
    return typeof decoded?.sessionId === 'string' ? decoded.sessionId : null;
  }

  /**
   * La sesión del refresh token: la que lleva firmada, y solo si el token es el
   * vigente de esa sesión (un token ya rotado o de una sesión revocada no vale).
   */
  async findMatchingSession(userId: string, refreshToken: string) {
    const sessionId = this.sessionIdOf(refreshToken);
    if (!sessionId) return null;
    const session = await this.prisma.userSession.findFirst({ where: { id: sessionId, userId } });
    if (!session) return null;
    return (await this.refreshTokenMatches(refreshToken, session.hashedRefreshToken)) ? session : null;
  }

  // ======================================================
  // MULTI-DEVICE SESSION MANAGEMENT
  // ======================================================

  async getUserSessions(userId: string, currentRefreshToken?: string, tokenSessionId?: string | null) {
    const sessions = await this.prisma.userSession.findMany({
      where: { userId },
      orderBy: { lastActiveAt: 'desc' },
    });

    // El access token ya trae su sesión: evita comparar bcrypt contra cada sesión
    // y funciona también para clientes que solo envían Bearer.
    let currentSessionId: string | null =
      tokenSessionId && sessions.some((s) => s.id === tokenSessionId) ? tokenSessionId : null;
    if (!currentSessionId && currentRefreshToken) {
      currentSessionId = (await this.findMatchingSession(userId, currentRefreshToken))?.id ?? null;
    }

    return sessions.map((s) => ({
      id: s.id,
      deviceType: s.deviceType,
      deviceName: s.deviceName,
      ipAddress: s.ipAddress,
      userAgent: s.userAgent,
      lastActiveAt: s.lastActiveAt,
      createdAt: s.createdAt,
      isCurrent: s.id === currentSessionId,
    }));
  }

  async revokeSession(userId: string, sessionId: string) {
    return this.prisma.userSession.deleteMany({
      where: { id: sessionId, userId },
    });
  }

  async revokeAllOtherSessions(userId: string, currentRefreshToken: string) {
    const matchedSession = await this.findMatchingSession(userId, currentRefreshToken);
    if (!matchedSession) {
      throw new UnauthorizedException('Sesión actual no identificada');
    }

    return this.prisma.userSession.deleteMany({
      where: {
        userId,
        id: { not: matchedSession.id },
      },
    });
  }

  async revokeSessionByToken(userId: string, refreshToken: string) {
    const session = await this.findMatchingSession(userId, refreshToken);
    if (session) {
      await this.prisma.userSession.delete({
        where: { id: session.id },
      });
    }
  }
}
