import { Inject, Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import type { Cache } from 'cache-manager';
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

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

/** Margen en que un token recién renovado aún entrega su reemplazo (recarga, otra pestaña). */
const REPLAY_WINDOW_MS = 60_000;
const REPLAY_ATTEMPTS = 5;
const REPLAY_WAIT_MS = 100;

@Injectable()
export class AuthTokenService {
  private readonly logger = new Logger(AuthTokenService.name);

  constructor(
    private jwtService: JwtService,
    private prisma: PrismaService,
    @Inject(CACHE_MANAGER) private cache: Cache,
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

  private async signTokens(
    userId: string,
    email: string,
    roleName: string,
    permissions: string[],
    sessionId: string,
  ): Promise<TokenPair> {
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

    return { accessToken, refreshToken };
  }

  async generateTokens(
    userId: string,
    email: string,
    roleName: string,
    permissions: string[],
    sessionMetadata?: SessionMetadata,
  ): Promise<TokenPair> {
    const sessionId = sessionMetadata?.sessionId || crypto.randomUUID();
    const { accessToken, refreshToken } = await this.signTokens(userId, email, roleName, permissions, sessionId);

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
  // ROTACIÓN DEL REFRESH TOKEN
  // ======================================================

  /**
   * Cambia el refresh token de una sesión. Solo lo logra quien encuentra el hash que leyó:
   * si otra pestaña renovó antes, devuelve null y hay que pedir `findReplacement`.
   */
  async rotateTokens(
    session: { id: string; hashedRefreshToken: string },
    presentedToken: string,
    user: { id: string; email: string; roleName: string; permissions: string[] },
    metadata?: SessionMetadata,
  ): Promise<TokenPair | null> {
    const pair = await this.signTokens(user.id, user.email, user.roleName, user.permissions, session.id);
    const { count } = await this.prisma.userSession.updateMany({
      where: { id: session.id, hashedRefreshToken: session.hashedRefreshToken },
      data: {
        hashedRefreshToken: await this.hashPassword(this.refreshDigest(pair.refreshToken)),
        lastActiveAt: new Date(),
        ipAddress: metadata?.ipAddress,
        userAgent: metadata?.userAgent,
        ...(metadata?.fcmToken ? { fcmToken: metadata.fcmToken } : {}),
      },
    });
    if (count === 0) return null;

    try {
      await this.cache.set(this.replayKey(presentedToken), this.seal(pair, presentedToken), REPLAY_WINDOW_MS);
    } catch (error) {
      // La renovación ya es válida: sin caché solo se pierde el margen.
      this.logger.warn(`No se guardó el margen de renovación: ${(error as Error).message}`);
    }
    return pair;
  }

  /**
   * El reemplazo que ya se emitió para un token recién renovado. Entrega el MISMO par, no uno
   * nuevo, y solo si la sesión sigue abierta y ese reemplazo es el vigente.
   */
  async findReplacement(userId: string, presentedToken: string): Promise<{ sessionId: string; tokens: TokenPair } | null> {
    const sessionId = this.sessionIdOf(presentedToken);
    if (!sessionId) return null;

    for (let attempt = 0; attempt < REPLAY_ATTEMPTS; attempt++) {
      // Quien ganó la renovación puede estar todavía guardando el reemplazo.
      if (attempt > 0) await new Promise((resolve) => setTimeout(resolve, REPLAY_WAIT_MS));
      const sealed = await this.cache.get<string>(this.replayKey(presentedToken)).catch(() => undefined);
      if (!sealed) continue;

      const tokens = this.unseal(sealed, presentedToken);
      const session = await this.prisma.userSession.findFirst({ where: { id: sessionId, userId } });
      if (!tokens || !session) return null;
      return (await this.refreshTokenMatches(tokens.refreshToken, session.hashedRefreshToken))
        ? { sessionId, tokens }
        : null;
    }
    return null;
  }

  private replayKey(token: string): string {
    return `auth:refresh-replay:${this.refreshDigest(token)}`;
  }

  /** El par se cifra con el token anterior: quien lea la caché no puede usarlo. */
  private sealKey(token: string): Buffer {
    return crypto.createHash('sha256').update(`refresh-replay:${token}`).digest();
  }

  private seal(pair: TokenPair, token: string): string {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', this.sealKey(token), iv);
    const data = Buffer.concat([cipher.update(JSON.stringify(pair), 'utf8'), cipher.final()]);
    return Buffer.concat([iv, cipher.getAuthTag(), data]).toString('base64');
  }

  private unseal(sealed: string, token: string): TokenPair | null {
    try {
      const raw = Buffer.from(sealed, 'base64');
      const decipher = crypto.createDecipheriv('aes-256-gcm', this.sealKey(token), raw.subarray(0, 12));
      decipher.setAuthTag(raw.subarray(12, 28));
      return JSON.parse(Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString('utf8'));
    } catch {
      return null;
    }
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
