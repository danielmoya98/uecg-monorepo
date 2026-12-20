import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { Prisma } from '../../../prisma/generated/client';
import { QueryAdminSessionsDto } from '../dto/query-admin-sessions.dto';
import { everyWordIn } from '../../common/helpers/search-words';
import { nullsLast, sortOrder, type SortColumns } from '../../common/helpers/sort';

/** Columnas ordenables de Sesiones. */
const SESSION_SORT: SortColumns<Prisma.UserSessionOrderByWithRelationInput> = {
  user: (dir) => [{ user: { fullName: dir } }, { lastActiveAt: 'desc' }],
  device: (dir) => [{ deviceName: nullsLast(dir) }, { lastActiveAt: 'desc' }],
  activity: (dir) => [{ lastActiveAt: dir }],
};

@Injectable()
export class AdminSessionsService {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  async list(query: QueryAdminSessionsDto, currentSessionId?: string | null) {
    const { page = 1, limit = 10, search, deviceType, userId } = query;
    const skip = (page - 1) * limit;

    const and: Prisma.UserSessionWhereInput[] = [];
    if (userId) and.push({ userId });
    if (deviceType === 'MOBILE') and.push({ deviceType: { startsWith: 'MOBILE' } });
    if (deviceType === 'WEB') and.push({ NOT: { deviceType: { startsWith: 'MOBILE' } } });
    if (search) {
      and.push(
        everyWordIn(search, (w) => {
          const contains = { contains: w, mode: 'insensitive' as const };
          return [
            { deviceName: contains },
            { ipAddress: contains },
            { user: { fullName: contains } },
            { user: { email: contains } },
          ];
        }) ?? {},
      );
    }
    const where: Prisma.UserSessionWhereInput = and.length ? { AND: and } : {};

    const [total, rows, totals] = await this.prisma.$transaction([
      this.prisma.userSession.count({ where }),
      this.prisma.userSession.findMany({
        where,
        skip,
        take: limit,
        orderBy: sortOrder(query.sort, SESSION_SORT, [{ lastActiveAt: 'desc' }]),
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
    return { revoked: sessions.length };
  }
}
