import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { PrismaService } from '../prisma/prisma.service';
import { RealtimeService } from '../realtime/realtime.service';
import { CreateSystemNotificationDto } from './dto/create-system-notification.dto';
import { SystemNotificationType } from '../../prisma/generated/client';

@Injectable()
export class SystemNotificationsService {
  private readonly logger = new Logger(SystemNotificationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly realtimeService: RealtimeService,
  ) {}

  /**
   * Obtiene las notificaciones del usuario ordenadas cronológicamente y el conteo no leído.
   */
  async getUserNotifications(userId: string, limit = 30) {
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
   * Crea una notificación individual, la persiste en BD y la emite en tiempo real vía SSE.
   */
  async createNotification(
    userId: string,
    dto: CreateSystemNotificationDto,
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

    this.logger.log(
      `🔔 Notificación creada y enviada a usuario ${userId}: "${dto.title}"`,
    );

    return notification;
  }

  /**
   * Envía una notificación a todos los usuarios con un rol específico (DIRECTOR, ADMINISTRATIVO, etc.).
   */
  async notifyRole(roleName: string, dto: CreateSystemNotificationDto) {
    const users = await this.prisma.user.findMany({
      where: {
        role: { name: roleName },
        status: 'ACTIVE',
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

  @OnEvent('reports.massive.completed')
  async handleReportsCompleted(payload: { userId: string; fileName: string }) {
    await this.createNotification(payload.userId, {
      type: SystemNotificationType.SUCCESS,
      title: 'Libretas Ley 070 Listas',
      message: 'El paquete de libretas escolares en formato ZIP está listo para descarga.',
      link: '/reports',
      metadata: { fileName: payload.fileName },
    });
  }

  @OnEvent('identity.massive.completed')
  async handleIdentityCompleted(payload: {
    userId: string;
    academicYearId: string;
    fileName: string;
  }) {
    await this.createNotification(payload.userId, {
      type: SystemNotificationType.SUCCESS,
      title: 'Carnets Escolares Listos',
      message: 'El lote de credenciales y códigos QR está listo para impresión.',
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
  }) {
    await this.notifyRole('DIRECTOR', {
      type: SystemNotificationType.ACTION_REQUIRED,
      title: 'Solicitud de Cambio de Nota',
      message: `${payload.teacherName} solicitó rectificar una calificación en ${payload.subjectName}${payload.courseName ? ` (${payload.courseName})` : ''}.`,
      link: '/grades',
      metadata: payload,
    });
  }

  @OnEvent('grade.change.resolved')
  async handleGradeChangeResolved(payload: {
    teacherUserId: string;
    status: 'APPROVED' | 'REJECTED';
    subjectName: string;
    reason?: string;
  }) {
    const isApproved = payload.status === 'APPROVED';
    await this.createNotification(payload.teacherUserId, {
      type: isApproved ? SystemNotificationType.SUCCESS : SystemNotificationType.WARNING,
      title: isApproved ? 'Solicitud de Nota Aprobada' : 'Solicitud de Nota Rechazada',
      message: isApproved
        ? `Dirección aprobó tu rectificación de calificación en ${payload.subjectName}.`
        : `Dirección rechazó tu rectificación en ${payload.subjectName}${payload.reason ? `: "${payload.reason}"` : '.'}`,
      link: '/grades',
      metadata: payload,
    });
  }

  @OnEvent('data.update.submitted')
  async handleDataUpdateSubmitted(payload: {
    studentName: string;
    enrollmentId: string;
  }) {
    const message = `Se recibió solicitud de actualización RUDE para el estudiante ${payload.studentName}.`;
    await this.notifyRole('ADMINISTRATIVO', {
      type: SystemNotificationType.ACTION_REQUIRED,
      title: 'Actualización RUDE Pendiente',
      message,
      link: '/data-updates',
      metadata: payload,
    });
    await this.notifyRole('DIRECTOR', {
      type: SystemNotificationType.INFO,
      title: 'Actualización RUDE Ingresada',
      message,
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
    const message = `Se registró una falta ${payload.faultType} para ${payload.studentName}${payload.courseName ? ` (${payload.courseName})` : ''}.`;
    await this.notifyRole('DIRECTOR', {
      type: SystemNotificationType.WARNING,
      title: 'Incidencia Disciplinaria Registrada',
      message,
      link: '/discipline',
      metadata: payload,
    });
    await this.notifyRole('ADMINISTRATIVO', {
      type: SystemNotificationType.WARNING,
      title: 'Incidencia Disciplinaria Registrada',
      message,
      link: '/discipline',
      metadata: payload,
    });
  }

  @OnEvent('attendance.justification.created')
  async handleAttendanceJustification(payload: {
    studentName: string;
    courseName?: string;
  }) {
    await this.notifyRole('ADMINISTRATIVO', {
      type: SystemNotificationType.INFO,
      title: 'Justificación de Inasistencia',
      message: `Se registró una justificación de inasistencia para ${payload.studentName}${payload.courseName ? ` (${payload.courseName})` : ''}.`,
      link: '/attendance',
      metadata: payload,
    });
  }
}
