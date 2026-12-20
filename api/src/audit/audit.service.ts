import { Injectable, Logger } from '@nestjs/common';

import { Cron, CronExpression } from '@nestjs/schedule';

import { OnEvent } from '@nestjs/event-emitter';

import { PrismaService } from '../prisma/prisma.service';

import { Prisma } from '../../prisma/generated/client';

import { QueryAuditDto } from './dto/query-audit.dto';

import { AUDIT_CATEGORIES } from './audit-classifier';

import { AuditHistoryService } from './audit-history.service';

import type { AuditEvent } from './interfaces/audit-event.interface';
import { everyWordIn } from '../common/helpers/search-words';
import { nullsLast, sortOrder, type SortColumns } from '../common/helpers/sort';

/** Columnas ordenables de Auditoría; los empates, del más reciente al más antiguo. */
const AUDIT_SORT: SortColumns<Prisma.AuditLogOrderByWithRelationInput> = {
  date: (dir) => [{ createdAt: dir }],
  actor: (dir) => [{ user: { fullName: dir } }, { actorLabel: nullsLast(dir) }, { createdAt: 'desc' }],
  method: (dir) => [{ method: dir }, { createdAt: 'desc' }],
  status: (dir) => [{ statusCode: dir }, { createdAt: 'desc' }],
};

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly history: AuditHistoryService,
  ) {}

  // ======================================================
  // ASYNC AUDIT LISTENER
  // ======================================================

  @OnEvent('system.audit.log', {
    async: true,
  })
  async handleAuditLog(event: AuditEvent) {
    try {
      // Sin el detalle de los cambios, la acción se registra igual.
      const changes = event.changes?.length
        ? await this.history.describe(event.changes).catch((error) => {
            this.logger.error('❌ No se pudo describir qué datos cambiaron', error);
            return [];
          })
        : [];

      await this.prisma.auditLog.create({
        data: {
          userId: event.userId,

          method: event.method,

          route: event.route,

          statusCode: event.statusCode,

          ipAddress: event.ipAddress,

          userAgent: event.userAgent,

          category: event.category,

          action: event.action,

          description: event.description,

          actorRole: event.actorRole,

          actorLabel: event.actorLabel,

          ...(changes.length && { changes: { createMany: { data: changes } } }),
        },
      });
    } catch (error) {
      this.logger.error('❌ Error escribiendo audit log', error);
    }
  }

  @OnEvent('institution.*', {
    async: true,
  })
  async handleInstitutionAuditEvent(payload: any) {
    this.logger.log('🛡️ Auditoría de Dominio: Evento de institución capturado');
    if (payload?.userId) {
      try {
        await this.prisma.auditLog.create({
          data: {
            userId: payload.userId,
            method: 'EVENT',
            route: `/institutions/${payload.institutionId || ''}`,
            statusCode: 200,
            userAgent: 'EventEmitter2 (Domain Event)',
          },
        });
      } catch (err) {
        this.logger.warn(
          'No se pudo registrar log de auditoría del evento institucional',
          err,
        );
      }
    }
  }

  @OnEvent('user.*', {
    async: true,
  })
  async handleUserAuditEvent(payload: any) {
    this.logger.log(
      `🛡️ Auditoría de Dominio: Evento de usuario capturado [${payload?.action || 'EVENT'}]`,
    );
    const actorId = payload?.performedById || payload?.userId;
    if (actorId) {
      try {
        await this.prisma.auditLog.create({
          data: {
            userId: actorId,
            method: payload.action || 'USER_EVENT',
            route: `/users/${payload.targetUserId || payload.userId || ''}`,
            statusCode: 200,
            userAgent: `DomainEvent: ${payload.action || 'user'} (${payload.description || ''})`,
          },
        });
      } catch (err) {
        this.logger.warn(
          'No se pudo registrar log de auditoría del evento de usuario',
          err,
        );
      }
    }
  }

  // ======================================================
  // PAGINATED LOGS
  // ======================================================

  async getLogs(query: QueryAuditDto) {
    const { page = 1, limit = 10, search, category, method, result, changes, role, userId, from, to } = query;

    const skip = (page - 1) * limit;

    const and: Prisma.AuditLogWhereInput[] = [];

    if (category) and.push({ category });
    if (method) and.push({ method });
    if (userId) and.push({ userId });
    if (changes) and.push({ changes: { some: {} } });
    if (role) and.push({ actorRole: role });
    if (result === 'SUCCESS') and.push({ statusCode: { lt: 400 } });
    if (result === 'ERROR') and.push({ statusCode: { gte: 400 } });
    if (from || to) {
      and.push({
        createdAt: {
          ...(from && { gte: new Date(from) }),
          ...(to && { lte: new Date(to) }),
        },
      });
    }

    // Búsqueda multi-campo: descripción, ruta, actor (usuario o instantánea) y método.
    if (search) {
      and.push({
        OR: [
          { method: { equals: search.trim().toUpperCase() } },
          everyWordIn(search, (w) => {
            const contains = { contains: w, mode: 'insensitive' as const };
            return [
              { description: contains },
              { route: contains },
              { actorLabel: contains },
              { user: { fullName: contains } },
              { user: { email: contains } },
            ];
          }) ?? {},
        ],
      });
    }

    const whereCondition: Prisma.AuditLogWhereInput = and.length ? { AND: and } : {};

    const [data, total] = await this.prisma.$transaction([
      this.prisma.auditLog.findMany({
        where: whereCondition,
        skip,
        take: limit,
        orderBy: sortOrder(query.sort, AUDIT_SORT, [{ createdAt: 'desc' }]),
        include: {
          user: {
            select: {
              fullName: true,
              email: true,
              role: { select: { name: true } },
            },
          },
          _count: { select: { changes: true } },
        },
      }),
      this.prisma.auditLog.count({ where: whereCondition }),
    ]);

    return {
      data: data.map(({ _count, ...log }) => ({ ...log, changeCount: _count.changes })),
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  // ======================================================
  // OPCIONES DE FILTRO (categorías, roles y actores con actividad)
  // ======================================================

  async getFilterOptions() {
    const [actorGroups, roleGroups] = await Promise.all([
      this.prisma.auditLog.groupBy({
        by: ['userId'],
        where: { userId: { not: null } },
        _count: { _all: true },
        orderBy: { _count: { userId: 'desc' } },
        take: 100,
      }),
      this.prisma.auditLog.groupBy({
        by: ['actorRole'],
        where: { actorRole: { not: null } },
      }),
    ]);

    const users = await this.prisma.user.findMany({
      where: { id: { in: actorGroups.map((g) => g.userId as string) } },
      select: { id: true, fullName: true, role: { select: { name: true } } },
    });
    const byId = new Map(users.map((u) => [u.id, u]));

    return {
      categories: AUDIT_CATEGORIES,
      roles: roleGroups.map((g) => g.actorRole as string).sort(),
      actors: actorGroups
        .map((g) => {
          const u = byId.get(g.userId as string);
          return u
            ? { id: u.id, label: u.fullName, role: u.role?.name ?? null, count: g._count._all }
            : null;
        })
        .filter(Boolean),
    };
  }

  // ======================================================
  // AUTO PURGE
  // ======================================================

  @Cron(CronExpression.EVERY_DAY_AT_3AM)
  async handleLogPurge() {
    this.logger.log('🧹 Iniciando purga de auditoría...');

    const retentionDays = Number(process.env.AUDIT_RETENTION_DAYS || 180);

    // Lo que cambió datos se guarda más: cubre la gestión entera y la siguiente.
    const changesDays = Math.max(retentionDays, Number(process.env.AUDIT_CHANGES_RETENTION_DAYS || 730));

    const daysAgo = (days: number) => {
      const date = new Date();
      date.setDate(date.getDate() - days);
      return date;
    };

    try {
      const { count } = await this.prisma.auditLog.deleteMany({
        where: {
          OR: [
            { createdAt: { lt: daysAgo(retentionDays) }, changes: { none: {} } },
            { createdAt: { lt: daysAgo(changesDays) } },
          ],
        },
      });

      this.logger.log(`✅ ${count} logs eliminados`);
    } catch (error) {
      this.logger.error('❌ Error purgando auditoría', error);
    }
  }
}
