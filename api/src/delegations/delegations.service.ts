import { BadRequestException, ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { EventEmitter2, OnEvent } from '@nestjs/event-emitter';
import { Cron } from '@nestjs/schedule';
import { Prisma } from '../../prisma/generated/client';
import { PrismaService } from '../prisma/prisma.service';
import { getAccountStanding } from '../common/account-standing';
import { everyWordIn } from '../common/helpers/search-words';
import {
  DELEGATION_TASKS,
  MAX_DELEGATION_DAYS,
  findDelegationTask,
  holdsTask,
  roleCanReceive,
} from '../auth/constants/delegation-tasks.constant';
import { todayInBolivia } from '../calendar-seasons/calendar-seasons.service';
import { CreateDelegationDto } from './dto/create-delegation.dto';
import { QueryDelegationsDto } from './dto/query-delegations.dto';

const DAY_MS = 86_400_000;

/** Medianoche de Bolivia (UTC-4, sin horario de verano) de una fecha «AAAA-MM-DD». */
function boliviaMidnight(ymd: string): Date {
  const date = new Date(`${ymd}T00:00:00.000-04:00`);
  // «2026-02-31» se convertiría en marzo: se rechaza.
  if (Number.isNaN(date.getTime()) || todayInBolivia(date) !== ymd) {
    throw new BadRequestException('La fecha no es válida.');
  }
  return date;
}

const ROLE_WITH_PERMISSIONS = {
  select: {
    name: true,
    permissions: { select: { permission: { select: { action: true, subject: true } } } },
  },
} as const;

const GRANT_SELECT = {
  id: true,
  task: true,
  reason: true,
  startsAt: true,
  expiresAt: true,
  revokedAt: true,
  createdAt: true,
  user: { select: { id: true, fullName: true, status: true, role: { select: { name: true } } } },
  grantedBy: { select: { id: true, fullName: true, status: true, role: ROLE_WITH_PERMISSIONS } },
  revokedBy: { select: { fullName: true } },
} satisfies Prisma.PermissionGrantSelect;

type GrantRow = Prisma.PermissionGrantGetPayload<{ select: typeof GRANT_SELECT }>;

type RoleRow = { permissions: { permission: { action: string; subject: string } }[] } | null | undefined;
const permissionsOf = (role: RoleRow) =>
  role?.permissions.map((rp) => `${rp.permission.action}:${rp.permission.subject}`) ?? [];

/** Lo que reciben los avisos (los envía SystemNotificationsService). */
export interface DelegationEvent {
  userId: string;
  taskLabel: string;
  link: string;
  startsAt: Date;
  expiresAt: Date;
}

@Injectable()
export class DelegationsService {
  private readonly logger = new Logger(DelegationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly events: EventEmitter2,
  ) {}

  /** Permisos del rol de una persona, sin contar lo que le hayan delegado: lo recibido no se vuelve a delegar. */
  private async rolePermissions(userId: string): Promise<string[]> {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { role: ROLE_WITH_PERMISSIONS } });
    return permissionsOf(user?.role);
  }

  /** Tareas que quien consulta puede delegar. */
  async tasks(requesterId: string) {
    const permissions = await this.rolePermissions(requesterId);
    return {
      maxDays: MAX_DELEGATION_DAYS,
      tasks: DELEGATION_TASKS.filter((t) => holdsTask(permissions, t)).map(
        ({ id, label, description, guardians }) => ({ id, label, description, guardians }),
      ),
    };
  }

  async findAll(query: QueryDelegationsDto) {
    const { page = 1, limit = 10, search, scope = 'current' } = query;
    const now = new Date();
    const where: Prisma.PermissionGrantWhereInput = {
      AND: [
        scope === 'current'
          ? { revokedAt: null, expiresAt: { gt: now } }
          : { OR: [{ revokedAt: { not: null } }, { expiresAt: { lte: now } }] },
        everyWordIn(search, (w) => [
          { user: { fullName: { contains: w, mode: 'insensitive' } } },
          { grantedBy: { fullName: { contains: w, mode: 'insensitive' } } },
        ]) ?? {},
      ],
    };
    const [total, rows] = await Promise.all([
      this.prisma.permissionGrant.count({ where }),
      this.prisma.permissionGrant.findMany({
        where,
        select: GRANT_SELECT,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: scope === 'current' ? [{ expiresAt: 'asc' }, { id: 'asc' }] : [{ createdAt: 'desc' }, { id: 'asc' }],
      }),
    ]);
    return {
      data: rows.map((g) => this.present(g, now)),
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  private present(g: GrantRow, now: Date) {
    const task = findDelegationTask(g.task);
    // Misma regla que aplica JwtStrategy en cada petición.
    const effective =
      !!task &&
      g.grantedBy.status === 'ACTIVE' &&
      holdsTask(permissionsOf(g.grantedBy.role), task) &&
      g.user.status === 'ACTIVE' &&
      roleCanReceive(g.user.role?.name, task);
    const status = g.revokedAt
      ? 'REVOKED'
      : g.expiresAt <= now
        ? 'EXPIRED'
        : !effective
          ? 'INEFFECTIVE'
          : g.startsAt > now
            ? 'SCHEDULED'
            : 'ACTIVE';
    return {
      id: g.id,
      task: g.task,
      taskLabel: task?.label ?? g.task,
      reason: g.reason,
      status,
      startsAt: g.startsAt,
      expiresAt: g.expiresAt,
      createdAt: g.createdAt,
      revokedAt: g.revokedAt,
      user: { id: g.user.id, fullName: g.user.fullName, role: g.user.role?.name },
      grantedBy: { id: g.grantedBy.id, fullName: g.grantedBy.fullName },
      revokedBy: g.revokedBy?.fullName ?? null,
    };
  }

  async create(dto: CreateDelegationDto, requesterId: string) {
    const task = findDelegationTask(dto.task);
    if (!task) throw new BadRequestException('Elige una tarea.');
    if (dto.userId === requesterId) throw new BadRequestException('No puedes delegarte una tarea a ti mismo.');
    if (!holdsTask(await this.rolePermissions(requesterId), task)) {
      throw new ForbiddenException('Solo puedes delegar tareas que tu propio rol permite.');
    }

    const now = new Date();
    const today = todayInBolivia(now);
    const startDate = dto.startDate ?? today;
    if (startDate < today) throw new BadRequestException('La fecha de inicio ya pasó.');
    if (dto.endDate < startDate) throw new BadRequestException('La fecha de fin es anterior a la de inicio.');
    const firstDay = boliviaMidnight(startDate);
    // Hasta el final del último día.
    const expiresAt = new Date(boliviaMidnight(dto.endDate).getTime() + DAY_MS);
    if (expiresAt.getTime() - firstDay.getTime() > MAX_DELEGATION_DAYS * DAY_MS) {
      throw new BadRequestException(`Una tarea se delega por ${MAX_DELEGATION_DAYS} días como máximo.`);
    }
    const startsAt = firstDay > now ? firstDay : now;

    const target = await this.prisma.user.findUnique({
      where: { id: dto.userId },
      select: { status: true, role: ROLE_WITH_PERMISSIONS },
    });
    if (!target || target.status !== 'ACTIVE') throw new BadRequestException('La cuenta no existe o está inactiva.');
    if (holdsTask(permissionsOf(target.role), task)) {
      throw new BadRequestException('Esta persona ya puede hacer esa tarea con su rol.');
    }
    if (!roleCanReceive(target.role?.name, task)) {
      throw new BadRequestException(
        target.role?.name === 'PADRE'
          ? 'Esta tarea muestra datos de otros estudiantes: no se puede delegar a un padre o madre.'
          : 'A esta cuenta no se le puede delegar esta tarea.',
      );
    }
    if ((await getAccountStanding(this.prisma, dto.userId, target.role.name)).readOnly) {
      throw new BadRequestException(
        'Esta cuenta es de solo consulta: ninguno de sus hijos está inscrito en la gestión vigente.',
      );
    }
    const overlap = await this.prisma.permissionGrant.findFirst({
      where: {
        userId: dto.userId,
        task: task.id,
        revokedAt: null,
        startsAt: { lt: expiresAt },
        expiresAt: { gt: startsAt },
      },
      select: { id: true },
    });
    if (overlap) throw new BadRequestException('Esta persona ya tiene esa tarea en esas fechas.');

    const grant = await this.prisma.permissionGrant.create({
      data: { userId: dto.userId, grantedById: requesterId, task: task.id, reason: dto.reason, startsAt, expiresAt },
      select: GRANT_SELECT,
    });
    this.events.emit('delegation.created', this.event(grant));
    return this.present(grant, now);
  }

  async revoke(id: string, requesterId: string) {
    // Con `revokedAt: null` en el filtro, dos clics a la vez no avisan dos veces.
    const now = new Date();
    const { count } = await this.prisma.permissionGrant.updateMany({
      where: { id, revokedAt: null, expiresAt: { gt: now } },
      data: { revokedAt: now, revokedById: requesterId },
    });
    if (!count) throw new NotFoundException('La delegación no existe o ya terminó.');
    const grant = await this.prisma.permissionGrant.findUniqueOrThrow({ where: { id }, select: GRANT_SELECT });
    this.events.emit('delegation.revoked', this.event(grant));
    return this.present(grant, now);
  }

  private event(g: { task: string; startsAt: Date; expiresAt: Date; user: { id: string } }): DelegationEvent {
    const task = findDelegationTask(g.task);
    return {
      userId: g.user.id,
      taskLabel: task?.label ?? g.task,
      link: task?.link ?? '/dashboard',
      startsAt: g.startsAt,
      expiresAt: g.expiresAt,
    };
  }

  /** Cuenta dada de baja: se cancela lo que delegó y lo que recibió, aunque luego se reactive. */
  @OnEvent('user.deactivated')
  async onUserDeactivated(payload: { targetUserId: string; performedById?: string }) {
    const now = new Date();
    try {
      await this.prisma.permissionGrant.updateMany({
        where: {
          revokedAt: null,
          expiresAt: { gt: now },
          OR: [{ userId: payload.targetUserId }, { grantedById: payload.targetUserId }],
        },
        data: { revokedAt: now, revokedById: payload.performedById ?? null },
      });
    } catch (error) {
      this.logger.error(`No se cancelaron las delegaciones de ${payload.targetUserId}: ${String(error)}`);
    }
  }

  /** Cada mañana avisa a quien mañana tendrá su último día. */
  @Cron('0 8 * * *', { timeZone: 'America/La_Paz' })
  async remindExpiring() {
    // Vencen al terminar mañana.
    const expiresAt = new Date(boliviaMidnight(todayInBolivia()).getTime() + 2 * DAY_MS);
    const rows = await this.prisma.permissionGrant.findMany({
      where: { revokedAt: null, expiresAt, startsAt: { lte: new Date() }, user: { status: 'ACTIVE' } },
      select: { task: true, startsAt: true, expiresAt: true, user: { select: { id: true } } },
    });
    for (const g of rows) this.events.emit('delegation.expiring', this.event(g));
    return rows.length;
  }
}
