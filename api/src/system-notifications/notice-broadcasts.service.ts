import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { FirebaseService } from '../firebase/firebase.service';
import { SystemNotificationsService } from './system-notifications.service';
import {
  BroadcastNoticeDto,
  NoticeAudienceDto,
  NoticeClassroomTarget,
} from './dto/broadcast-notice.dto';
import { SystemNotificationType } from '../../prisma/generated/client';
import { CURRENT_ENROLLMENT, activeMemberWhere } from '../common/account-standing';

/** Tope de destinatarios por envío, para evitar un disparo masivo accidental. */
const MAX_RECIPIENTS = 3000;
const FCM_CHUNK = 500;

export interface AudiencePreview {
  total: number;
  byGroup: { label: string; count: number }[];
  withDevice: number;
}

@Injectable()
export class NoticeBroadcastsService {
  private readonly logger = new Logger(NoticeBroadcastsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: SystemNotificationsService,
    private readonly firebase: FirebaseService,
  ) {}

  /** Resuelve la audiencia a un conjunto de IDs de usuario activos, por grupo. */
  private async resolveAudience(audience: NoticeAudienceDto) {
    const roles = [...new Set((audience.roles ?? []).map((r) => r.toUpperCase()))];
    const classroomIds = audience.classroomIds ?? [];
    const targets: NoticeClassroomTarget[] =
      audience.classroomTargets && audience.classroomTargets.length > 0
        ? audience.classroomTargets
        : ['PADRE', 'ESTUDIANTE'];

    if (roles.length === 0 && classroomIds.length === 0) {
      throw new BadRequestException('Selecciona al menos un rol o un curso destinatario.');
    }

    const groups = new Map<string, Set<string>>();
    const add = (label: string, ids: string[]) => {
      if (ids.length === 0) return;
      const set = groups.get(label) ?? new Set<string>();
      ids.forEach((id) => set.add(id));
      groups.set(label, set);
    };

    if (roles.length > 0) {
      const found = await this.prisma.role.findMany({
        where: { name: { in: roles } },
        select: { name: true },
      });
      const unknown = roles.filter((r) => !found.some((f) => f.name === r));
      if (unknown.length > 0) {
        throw new BadRequestException(`Rol inexistente: ${unknown.join(', ')}`);
      }
      // Egresados y tutores sin hijos inscritos ya no reciben avisos nuevos.
      for (const role of roles) {
        const users = await this.prisma.user.findMany({
          where: { role: { name: role }, status: 'ACTIVE', ...activeMemberWhere(role) },
          select: { id: true },
        });
        add(`Rol ${role}`, users.map((u) => u.id));
      }
    }

    if (classroomIds.length > 0) {
      const activeEnrollment = {
        classroomId: { in: classroomIds },
        ...CURRENT_ENROLLMENT,
      };
      if (targets.includes('PADRE')) {
        const users = await this.prisma.user.findMany({
          where: {
            status: 'ACTIVE',
            guardian: { students: { some: { student: { enrollments: { some: activeEnrollment } } } } },
          },
          select: { id: true },
        });
        add('Padres de los cursos', users.map((u) => u.id));
      }
      if (targets.includes('ESTUDIANTE')) {
        const users = await this.prisma.user.findMany({
          where: {
            status: 'ACTIVE',
            student: { enrollments: { some: activeEnrollment } },
          },
          select: { id: true },
        });
        add('Estudiantes de los cursos', users.map((u) => u.id));
      }
      if (targets.includes('DOCENTE')) {
        const assignments = await this.prisma.teacherAssignment.findMany({
          where: { classroomId: { in: classroomIds }, teacher: { status: 'ACTIVE' } },
          select: { teacherId: true },
        });
        add('Docentes de los cursos', assignments.map((a) => a.teacherId));
      }
    }

    const all = new Set<string>();
    groups.forEach((set) => set.forEach((id) => all.add(id)));
    return { userIds: [...all], groups };
  }

  private async fcmTokens(userIds: string[]): Promise<string[]> {
    if (userIds.length === 0) return [];
    const sessions = await this.prisma.userSession.findMany({
      where: { userId: { in: userIds }, fcmToken: { not: null } },
      select: { fcmToken: true },
    });
    return [...new Set(sessions.map((s) => s.fcmToken as string))];
  }

  async preview(audience: NoticeAudienceDto): Promise<AudiencePreview> {
    const { userIds, groups } = await this.resolveAudience(audience);
    const tokens = await this.fcmTokens(userIds);
    const withDevice = tokens.length > 0
      ? new Set(
          (
            await this.prisma.userSession.findMany({
              where: { userId: { in: userIds }, fcmToken: { not: null } },
              select: { userId: true },
            })
          ).map((s) => s.userId),
        ).size
      : 0;
    return {
      total: userIds.length,
      withDevice,
      byGroup: [...groups.entries()].map(([label, set]) => ({ label, count: set.size })),
    };
  }

  async send(dto: BroadcastNoticeDto, senderId: string) {
    const { userIds } = await this.resolveAudience(dto);
    if (userIds.length === 0) {
      throw new BadRequestException('La audiencia seleccionada no tiene usuarios activos.');
    }
    if (userIds.length > MAX_RECIPIENTS) {
      throw new BadRequestException(
        `La audiencia (${userIds.length}) supera el máximo de ${MAX_RECIPIENTS} destinatarios por envío.`,
      );
    }

    const type = dto.type ?? SystemNotificationType.INFO;

    // 1. Bandeja de notificaciones (DB + SSE) en lotes
    for (let i = 0; i < userIds.length; i += 50) {
      await Promise.all(
        userIds.slice(i, i + 50).map((uid) =>
          this.notifications.createNotification(uid, {
            type,
            title: dto.title,
            message: dto.message,
            link: dto.link,
            metadata: { source: 'NOTICE_BROADCAST', senderId },
          }, { push: false }),
        ),
      );
    }

    // 2. Push FCM en lotes (límite de 500 tokens por llamada)
    const tokens = await this.fcmTokens(userIds);
    let pushSent = 0;
    let pushFailed = 0;
    for (let i = 0; i < tokens.length; i += FCM_CHUNK) {
      try {
        const res = await this.firebase.sendMulticastNotification(
          tokens.slice(i, i + FCM_CHUNK),
          dto.title,
          dto.message,
          { type: 'SYSTEM_NOTICE', noticeType: type, ...(dto.link ? { link: dto.link } : {}) },
        );
        pushSent += res?.successCount ?? 0;
        pushFailed += res?.failureCount ?? 0;
      } catch (error) {
        pushFailed += Math.min(FCM_CHUNK, tokens.length - i);
        this.logger.error('Falla enviando un lote push del aviso', error as Error);
      }
    }

    // 3. Historial
    const record = await this.prisma.noticeBroadcast.create({
      data: {
        senderId,
        title: dto.title,
        message: dto.message,
        type,
        link: dto.link,
        audience: {
          roles: dto.roles ?? [],
          classroomIds: dto.classroomIds ?? [],
          classroomTargets: dto.classroomTargets ?? [],
        },
        recipientsCount: userIds.length,
        pushSent,
        pushFailed,
      },
    });

    this.logger.log(
      `📣 Aviso "${dto.title}" enviado por ${senderId}: ${userIds.length} destinatarios, push ${pushSent}/${tokens.length}`,
    );

    return record;
  }

  /** Opciones para armar la audiencia: roles activos y cursos de la gestión vigente. */
  async audiences() {
    const [roles, classrooms] = await Promise.all([
      this.prisma.role.findMany({
        where: { isTemplate: false },
        select: { name: true, description: true, _count: { select: { users: true } } },
        orderBy: { name: 'asc' },
      }),
      this.prisma.classroom.findMany({
        where: { academicYear: { status: 'ACTIVE' } },
        select: { id: true, grade: true, section: true, level: true },
        orderBy: [{ level: 'asc' }, { grade: 'asc' }, { section: 'asc' }],
      }),
    ]);
    return {
      roles: roles.map((r) => ({
        name: r.name,
        description: r.description,
        users: r._count.users,
      })),
      classrooms: classrooms.map((c) => ({
        id: c.id,
        label: `${c.grade} "${c.section}" - ${c.level}`,
      })),
    };
  }

  async history(page = 1, limit = 20) {
    // Un parámetro no numérico (?page=abc) llega como NaN: se usa el valor por defecto.
    if (!Number.isFinite(page)) page = 1;
    if (!Number.isFinite(limit)) limit = 20;
    const take = Math.min(Math.max(limit, 1), 50);
    page = Math.max(Math.trunc(page), 1);
    const skip = (page - 1) * take;
    const [total, items] = await Promise.all([
      this.prisma.noticeBroadcast.count(),
      this.prisma.noticeBroadcast.findMany({
        orderBy: { createdAt: 'desc' },
        skip,
        take,
        include: { sender: { select: { id: true, fullName: true } } },
      }),
    ]);
    return { data: items, meta: { total, page, limit: take, totalPages: Math.ceil(total / take) } };
  }
}
