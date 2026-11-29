import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import type { Cache } from 'cache-manager';
import { PrismaService } from '../../prisma/prisma.service';
import { Prisma } from '../../../prisma/generated/client';
import { QueryAdminSessionsDto } from '../dto/query-admin-sessions.dto';

@Injectable()
export class AdminSessionsService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CACHE_MANAGER) private readonly cache: Cache,
  ) {}

  async list(query: QueryAdminSessionsDto, currentSessionId?: string | null) {
    const { page = 1, limit = 10, search, deviceType, userId } = query;
    const skip = (page - 1) * limit;

    const and: Prisma.UserSessionWhereInput[] = [];
    if (userId) and.push({ userId });
    if (deviceType === 'MOBILE') and.push({ deviceType: { startsWith: 'MOBILE' } });
    if (deviceType === 'WEB') and.push({ NOT: { deviceType: { startsWith: 'MOBILE' } } });
    if (search) {
      const contains = { contains: search, mode: 'insensitive' as const };
      and.push({
        OR: [
          { deviceName: contains },
          { ipAddress: contains },
          { user: { fullName: contains } },
          { user: { email: contains } },
        ],
      });
    }
    const where: Prisma.UserSessionWhereInput = and.length ? { AND: and } : {};

    const [total, rows, totals] = await this.prisma.$transaction([
      this.prisma.userSession.count({ where }),
      this.prisma.userSession.findMany({
        where,
        skip,
        take: limit,
        orderBy: { lastActiveAt: 'desc' },
        select: {
          id: true,
          userId: true,
          deviceType: true,
          deviceName: true,
          ipAddress: true,
          userAgent: true,
          lastActiveAt: true,
          createdAt: true,
          fcmToken: true,
          user: {
            select: {
              fullName: true,
              email: true,
              status: true,
              role: { select: { name: true } },
            },
          },
        },
      }),
      this.prisma.userSession.count(),
    ]);

    return {
      data: rows.map((s) => ({
        id: s.id,
        userId: s.userId,
        deviceType: s.deviceType,
        deviceName: s.deviceName,
        ipAddress: s.ipAddress,
        userAgent: s.userAgent,
        lastActiveAt: s.lastActiveAt,
        createdAt: s.createdAt,
        hasPush: !!s.fcmToken,
        isCurrent: !!currentSessionId && s.id === currentSessionId,
        user: {
          fullName: s.user.fullName,
          email: s.user.email,
          status: s.user.status,
          role: s.user.role?.name ?? null,
        },
      })),
      meta: { total, page, limit, totalPages: Math.ceil(total / limit), allSessions: totals },
    };
  }

  async revoke(sessionId: string) {
    const session = await this.prisma.userSession.findUnique({
      where: { id: sessionId },
      select: { id: true },
    });
    if (!session) throw new NotFoundException('Sesión no encontrada');

    await this.prisma.userSession.delete({ where: { id: sessionId } });
    await this.invalidate([sessionId]);
    return { revoked: 1 };
  }

  async revokeAllOfUser(userId: string, exceptSessionId?: string | null) {
    const sessions = await this.prisma.userSession.findMany({
      where: {
        userId,
        ...(exceptSessionId ? { id: { not: exceptSessionId } } : {}),
      },
      select: { id: true },
    });
    if (sessions.length === 0) return { revoked: 0 };

    await this.prisma.userSession.deleteMany({
      where: { id: { in: sessions.map((s) => s.id) } },
    });
    await this.invalidate(sessions.map((s) => s.id));
    return { revoked: sessions.length };
  }

  /** Quita el aval en caché para que el token deje de valer de inmediato. */
  private async invalidate(ids: string[]) {
    await Promise.all(
      ids.map((id) =>
        this.cache.del(`auth:session-alive:${id}`).catch(() => undefined),
      ),
    );
  }
}
