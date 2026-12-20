import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { PrismaService } from '../prisma/prisma.service';
import { RealtimeService } from '../realtime/realtime.service';
import { FirebaseService } from '../firebase/firebase.service';
import { CreateSystemNotificationDto } from './dto/create-system-notification.dto';
import { SystemNotificationType } from '../../prisma/generated/client';
import { activeMemberWhere } from '../common/account-standing';
import { DELEGATION_TASKS } from '../auth/constants/delegation-tasks.constant';
import type { DelegationEvent } from '../delegations/delegations.service';

/** «20 de marzo» en hora de Bolivia. */
const dayLabel = (date: Date) =>
  new Intl.DateTimeFormat('es-BO', { timeZone: 'America/La_Paz', day: 'numeric', month: 'long' }).format(date);

@Injectable()
export class SystemNotificationsService {
  private readonly logger = new Logger(SystemNotificationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly realtimeService: RealtimeService,
    private readonly firebase: FirebaseService,
  ) {}

  /**
   * Obtiene las notificaciones del usuario ordenadas cronológicamente y el conteo no leído.
   */
  async getUserNotifications(userId: string, requested = 30) {
    // Tope y valor por defecto también ante `?limit=abc` (NaN rompía la consulta).
    const limit = Math.min(Math.max(1, Number(requested) || 30), 100);
    const [notifications, unreadCount] = await Promise.all([
      this.prisma.notification.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: limit,
      }),
      this.prisma.notification.count({
        where: { userId, read: false },
      }),
    ]);

    return {
      notifications,
      unreadCount,
    };
  }

  /**
   * Marca una notificación como leída verificando propiedad.
   */
  async markAsRead(userId: string, id: string) {
    const notification = await this.prisma.notification.findFirst({
      where: { id, userId },
    });

    if (!notification) {
      throw new NotFoundException('Notificación no encontrada');
    }

    return await this.prisma.notification.update({
      where: { id },
      data: { read: true },
    });
  }

  /**
   * Marca todas las notificaciones pendientes de un usuario como leídas.
   */
  async markAllAsRead(userId: string) {
    return await this.prisma.notification.updateMany({
      where: { userId, read: false },
      data: { read: true },
    });
  }

  /**
   * Crea una notificación individual, la persiste en BD, la emite en tiempo real vía SSE
   * (panel web) y la envía como push a los celulares del usuario.
   *
   * `push: false` cuando quien llama ya manda su propio push con datos específicos
   * (asistencia, retiros, citaciones, comunicados), para no duplicar el aviso.
   */
  async createNotification(
    userId: string,
    dto: CreateSystemNotificationDto,
    options: { push?: boolean } = {},
  ) {
    const notification = await this.prisma.notification.create({
      data: {
        userId,
        type: dto.type || SystemNotificationType.INFO,
        title: dto.title,
        message: dto.message,
        link: dto.link,
        metadata: dto.metadata || undefined,
      },
    });

    // Envío en tiempo real mediante el canal SSE existente
    this.realtimeService.sendToUser(userId, {
      type: 'notification-received',
      data: notification,
    });

    if (options.push !== false) {
      await this.pushToUser(userId, notification);
    }

    this.logger.log(
      `🔔 Notificación creada y enviada a usuario ${userId}: "${dto.title}"`,
    );

    return notification;
  }

  /** Push FCM a las sesiones móviles del usuario. Un fallo nunca tumba la notificación. */
  private async pushToUser(
    userId: string,
    n: { id: string; type: string; title: string; message: string; link: string | null; metadata: unknown },
  ) {
    if (!this.firebase.isReady) return;
    try {
      const sessions = await this.prisma.userSession.findMany({
        where: { userId, fcmToken: { not: null } },
        select: { fcmToken: true },
      });
      const tokens = [...new Set(sessions.map((s) => s.fcmToken).filter((t): t is string => !!t))];
      if (tokens.length === 0) return;

      const meta = (n.metadata ?? {}) as Record<string, unknown>;
      // FCM solo admite valores de texto en `data`.
      const data: Record<string, string> = {
        type: typeof meta.type === 'string' ? meta.type : 'SYSTEM_NOTIFICATION',
        notificationId: n.id,
        severity: n.type,
      };
      if (n.link) data.link = n.link;

      await this.firebase.sendMulticastNotification(tokens, n.title, n.message, data);
    } catch (error) {
      this.logger.warn(`Push omitido para ${userId}: ${String(error)}`);
    }
  }

  /**
   * Envía una notificación a todos los usuarios con un rol específico. Preferir `notifyPermission`.
   */
  async notifyRole(roleName: string, dto: CreateSystemNotificationDto) {
    const users = await this.prisma.user.findMany({
      where: {
        role: { name: roleName },
        status: 'ACTIVE',
        ...activeMemberWhere(roleName),
      },
      select: { id: true },
    });

    if (users.length === 0) {
      this.logger.debug(`No se encontraron usuarios activos con el rol ${roleName}`);
      return [];
    }

    const created = await Promise.all(
      users.map((u) => this.createNotification(u.id, dto)),
    );

    return created;
  }

  /**
   * Notifica a los usuarios activos cuyo rol tiene alguno de los permisos dados
   * (formato `accion:alcance:Sujeto`). Así el aviso llega a quien atiende la tarea
   * (hoy Dirección; mañana Secretaría o Regencia si se activan) sin nombres de rol
   * escritos en el código. También llega a quien tiene la tarea delegada. El Super Admin (`manage:all:all`) no se incluye.
   */
  async notifyPermission(permissions: string[], dto: CreateSystemNotificationDto) {
    const pairs = permissions
      .map((p) => {
        const i = p.lastIndexOf(':');
        return i > 0 ? { action: p.slice(0, i), subject: p.slice(i + 1) } : null;
      })
      .filter((x): x is { action: string; subject: string } => !!x);
    if (pairs.length === 0) return [];

    const now = new Date();
    const tasks = DELEGATION_TASKS.filter((t) => t.permissions.some((p) => permissions.includes(p))).map((t) => t.id);
    const users = await this.prisma.user.findMany({
      where: {
        status: 'ACTIVE',
        OR: [
          { role: { permissions: { some: { permission: { OR: pairs } } } } },
          {
            receivedGrants: {
              some: {
                task: { in: tasks },
                revokedAt: null,
                startsAt: { lte: now },
                expiresAt: { gt: now },
                grantedBy: { status: 'ACTIVE' },
              },
            },
          },
        ],
      },
      select: { id: true },
    });
    if (users.length === 0) {
      this.logger.debug(`Sin usuarios activos con permisos ${permissions.join(', ')}`);
      return [];
    }
    return Promise.all(users.map((u) => this.createNotification(u.id, dto)));
  }

  /**
   * Envía una notificación a una lista de usuarios específicos.
   */
  async notifyUsers(userIds: string[], dto: CreateSystemNotificationDto) {
    return await Promise.all(
      userIds.map((uid) => this.createNotification(uid, dto)),
    );
  }

  // ==========================================
  // EVENT LISTENERS DEL SISTEMA (EventEmitter2)
  // ==========================================

  @OnEvent('delegation.created')
  async handleDelegationCreated(d: DelegationEvent) {
    // El último día es el anterior a la medianoche en que vence.
    const until = dayLabel(new Date(d.expiresAt.getTime() - 1));
    const from = d.startsAt > new Date() ? `Desde el ${dayLabel(d.startsAt)} y hasta` : 'Hasta';
    await this.createNotification(d.userId, {
      type: SystemNotificationType.INFO,
      title: `Te delegaron: ${d.taskLabel}`,
      message: `${from} el ${until} puedes hacer esta tarea en el panel web, con tu misma cuenta.`,
      link: d.link,
    });
  }

  @OnEvent('delegation.expiring')
  async handleDelegationExpiring(d: DelegationEvent) {
    await this.createNotification(d.userId, {
      type: SystemNotificationType.WARNING,
      title: `Mañana termina: ${d.taskLabel}`,
      message: 'Mañana es tu último día con esta tarea delegada. Si necesitas más tiempo, habla con Dirección.',
      link: d.link,
    });
  }

  @OnEvent('delegation.revoked')
  async handleDelegationRevoked(d: DelegationEvent) {
    await this.createNotification(d.userId, {
      type: SystemNotificationType.INFO,
      title: `Terminó tu tarea: ${d.taskLabel}`,
      message: 'Dirección retiró esta tarea delegada. Tu cuenta sigue funcionando como siempre.',
      link: '/dashboard',
    });
  }

  @OnEvent('identity.massive.completed')
  async handleIdentityCompleted(payload: {
    userId: string;
    academicYearId: string;
    fileName: string;
    generated?: number;
    skipped?: number;
    skippedNames?: string[];
  }) {
    const skipped = payload.skipped ?? 0;
    await this.createNotification(payload.userId, {
      type: skipped > 0 ? SystemNotificationType.WARNING : SystemNotificationType.SUCCESS,
      title: skipped > 0 ? 'Carnets listos con omisiones' : 'Carnets Escolares Listos',
      message:
        skipped > 0
          ? `Se generaron ${payload.generated ?? 0} carnets; ${skipped} no se pudieron generar (${(payload.skippedNames ?? []).slice(0, 5).join(', ')}${skipped > 5 ? '…' : ''}). La lista completa está en NO_GENERADOS.txt dentro del ZIP.`
          : 'El lote de credenciales y códigos QR está listo para impresión.',
      link: '/identity',
      metadata: {
        fileName: payload.fileName,
        academicYearId: payload.academicYearId,
        downloadEndpoint: `/identity/export/zip/download/${payload.fileName}`,
      },
    });
  }

  @OnEvent('timetables.massive.completed')
  async handleTimetablesCompleted(payload: {
    userId: string;
    academicYearId: string;
    fileName: string;
  }) {
    await this.createNotification(payload.userId, {
      type: SystemNotificationType.SUCCESS,
      title: 'Horarios Escolares Listos',
      message: 'El archivo ZIP con los horarios escolares está listo para descarga.',
      link: '/timetables',
      metadata: {
        fileName: payload.fileName,
        academicYearId: payload.academicYearId,
        downloadEndpoint: `/timetables/export/zip/download/${payload.fileName}`,
      },
    });
  }

  @OnEvent('grade.change.requested')
  async handleGradeChangeRequested(payload: {
    teacherName: string;
    subjectName: string;
    courseName?: string;
    studentName?: string;
  }) {
    const course = payload.courseName ? ` (${payload.courseName})` : '';
    const student = payload.studentName ? ` de ${payload.studentName}` : '';
    await this.notifyPermission(['manage:all:GradeChangeRequest'], {
      type: SystemNotificationType.ACTION_REQUIRED,
      title: 'Solicitud de Cambio de Nota',
      message: `${payload.teacherName} pide corregir la nota${student} en ${payload.subjectName}${course}.`,
      link: '/grades',
      metadata: payload,
    });
  }

  @OnEvent('grade.change.resolved')
  async handleGradeChangeResolved(payload: {
    teacherUserId: string;
    status: 'APPROVED' | 'REJECTED';
    subjectName: string;
    courseName?: string;
    studentName?: string;
    reason?: string;
  }) {
    const isApproved = payload.status === 'APPROVED';
    const where = `${payload.studentName ? `la nota de ${payload.studentName} en ` : ''}${payload.subjectName}${payload.courseName ? ` (${payload.courseName})` : ''}`;
    await this.createNotification(payload.teacherUserId, {
      type: isApproved ? SystemNotificationType.SUCCESS : SystemNotificationType.WARNING,
      title: isApproved ? 'Solicitud de Nota Aprobada' : 'Solicitud de Nota Rechazada',
      message: isApproved
        ? `Dirección aprobó tu corrección de ${where}.`
        : `Dirección rechazó tu corrección de ${where}${payload.reason ? `: "${payload.reason}"` : '.'}`,
      link: '/grades',
      metadata: payload,
    });
  }

  @OnEvent('data.update.submitted')
  async handleDataUpdateSubmitted(payload: {
    studentName: string;
    enrollmentId: string;
  }) {
    await this.notifyPermission(['update:all:Student'], {
      type: SystemNotificationType.ACTION_REQUIRED,
      title: 'Actualización RUDE Pendiente',
      message: `Se recibió solicitud de actualización RUDE para el estudiante ${payload.studentName}.`,
      link: '/data-updates',
      metadata: payload,
    });
  }

  @OnEvent('discipline.incident.created')
  async handleDisciplineCreated(payload: {
    studentName: string;
    faultType: string;
    courseName?: string;
  }) {
    await this.notifyPermission(['manage:all:Discipline'], {
      type: SystemNotificationType.WARNING,
      title: 'Incidencia Disciplinaria Registrada',
      message: `Se registró una falta ${payload.faultType} para ${payload.studentName}${payload.courseName ? ` (${payload.courseName})` : ''}.`,
      link: '/discipline',
      metadata: payload,
    });
  }

  @OnEvent('attendance.justification.created')
  async handleAttendanceJustification(payload: {
    studentName: string;
    courseName?: string;
    fromGuardian?: boolean;
  }) {
    // Las cargadas por el propio personal no necesitan revisión.
    if (!payload.fromGuardian) return;
    await this.notifyPermission(['manage:all:Attendance'], {
      type: SystemNotificationType.ACTION_REQUIRED,
      title: 'Solicitud de Justificación',
      message: `Un tutor solicitó justificar la inasistencia de ${payload.studentName}${payload.courseName ? ` (${payload.courseName})` : ''}.`,
      link: '/attendance',
      metadata: payload,
    });
  }
}
