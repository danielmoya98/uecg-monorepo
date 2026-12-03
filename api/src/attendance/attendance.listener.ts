import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { FirebaseService } from '../firebase/firebase.service';
import { PrismaService } from '../prisma/prisma.service';
import { SystemNotificationsService } from '../system-notifications/system-notifications.service';
import {
  AttendanceStatus,
  NotificationFrequency,
  SystemNotificationType,
} from '../../prisma/generated/client';
import { SystemPermissions } from '../auth/constants/permissions.constant';

@Injectable()
export class AttendanceListener {
  private readonly logger = new Logger(AttendanceListener.name);

  constructor(
    private firebaseService: FirebaseService,
    private prisma: PrismaService,
    private notificationsService: SystemNotificationsService,
  ) {}

  @OnEvent('attendance.qr.scanned', { async: true })
  @OnEvent('attendance.manual.registered', { async: true })
  async handleSingleAttendance(payload: any) {
    try {
      await this.processSmartNotification(
        payload.enrollmentId,
        payload.status,
        payload.timestamp,
        payload.institutionRules,
      );
    } catch (error) {
      this.logger.error(
        `Error enviando notificación Push para enrollment ${payload.enrollmentId}`,
        error,
      );
    }
  }

  /**
   * Un carnet de otro curso en el escáner de una clase: no se registró, y Dirección
   * (quien gestiona la asistencia) recibe el aviso en la campana y en el celular.
   */
  @OnEvent('attendance.qr.foreign-student', { async: true })
  async handleForeignStudentScan(p: {
    studentName: string;
    ownLabel: string;
    blockLabel: string;
    subjectName: string;
    time: string;
  }) {
    try {
      await this.notificationsService.notifyPermission([SystemPermissions.MANAGE_ALL_ATTENDANCE], {
        type: SystemNotificationType.WARNING,
        title: 'Carnet de otro curso en clase',
        message: `${p.studentName} (${p.ownLabel}) intentó registrar asistencia en ${p.subjectName} de ${p.blockLabel} a las ${p.time}. No se registró.`,
        link: '/attendance',
        metadata: { type: 'QR_FOREIGN_STUDENT' },
      });
    } catch (error) {
      this.logger.error('No se pudo avisar del carnet de otro curso', error);
    }
  }

  @OnEvent('attendance.bulk.registered', { async: true })
  async handleBulkAttendance(payload: any) {
    // Para asistencia masiva, enviamos las notificaciones en paralelo pero sin bloquear el backend
    const promises = payload.records.map((record: any) =>
      this.processSmartNotification(
        record.enrollmentId,
        record.status,
        payload.timestamp,
        payload.institutionRules,
      ).catch((e) =>
        this.logger.error(
          `Error enviando Push masivo para enrollment ${record.enrollmentId}`,
          e,
        ),
      ),
    );
    await Promise.allSettled(promises);
  }

  @OnEvent('attendance.justification.reviewed', { async: true })
  async handleJustificationReviewed(payload: {
    enrollmentId: string;
    justificationId: string;
    approved: boolean;
    startDate: Date;
    endDate: Date;
  }) {
    try {
      const enrollment = await this.prisma.enrollment.findUnique({
        where: { id: payload.enrollmentId },
        select: {
          student: {
            select: {
              id: true,
              names: true,
              guardians: {
                select: {
                  guardian: {
                    select: {
                      user: {
                        select: {
                          id: true,
                          sessions: {
                            where: { fcmToken: { not: null } },
                            select: { fcmToken: true },
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      });
      if (!enrollment) return;

      const tokens = new Set<string>();
      const userIds = new Set<string>();
      enrollment.student.guardians.forEach((g) => {
        if (g.guardian.user?.id) userIds.add(g.guardian.user.id);
        g.guardian.user?.sessions?.forEach((s) => {
          if (s.fcmToken) tokens.add(s.fcmToken);
        });
      });
      if (tokens.size === 0 && userIds.size === 0) return;

      const fmt = (d: Date) => {
        const iso = new Date(d).toISOString().split('T')[0];
        const [y, m, day] = iso.split('-');
        return `${day}/${m}/${y}`;
      };
      const start = fmt(payload.startDate);
      const end = fmt(payload.endDate);
      const range = start === end ? start : `${start} al ${end}`;
      const firstName = enrollment.student.names.split(' ')[0];

      const title = payload.approved
        ? 'Justificación aprobada ✅'
        : 'Justificación rechazada ❌';
      const body = payload.approved
        ? `La ausencia de ${firstName} (${range}) fue justificada.`
        : `La solicitud de justificación de ${firstName} (${range}) fue rechazada. Consulte con Dirección.`;

      // Bandeja de la app del tutor (aunque no tenga push activo).
      await Promise.allSettled(
        Array.from(userIds).map((userId) =>
          this.notificationsService.createNotification(userId, {
            type: payload.approved ? 'SUCCESS' : 'WARNING',
            title,
            message: body,
            metadata: {
              type: 'JUSTIFICATION_REVIEWED',
              studentId: enrollment.student.id,
              justificationId: payload.justificationId,
            },
          } as any, { push: false }),
        ),
      );
      if (tokens.size === 0) return;

      await this.firebaseService.sendMulticastNotification(
        Array.from(tokens),
        title,
        body,
        {
          type: 'JUSTIFICATION_REVIEWED',
          status: payload.approved ? 'APPROVED' : 'REJECTED',
          studentId: enrollment.student.id,
          justificationId: payload.justificationId,
        },
      );
    } catch (error) {
      this.logger.error(
        `Error enviando push de justificación ${payload.justificationId}`,
        error,
      );
    }
  }

  @OnEvent('attendance.period.unregistered', { async: true })
  async handleUnregisteredPeriodAlert(payload: any) {
    try {
      this.logger.log(
        `[NOTIFICACIÓN DOCENTE] Periodo sin registrar para ${payload.responsibleTeacherName} (${payload.responsibleTeacherEmail}) en ${payload.subjectName} - ${payload.classroomName}`,
      );

      // Enviar notificación Push a las sesiones móviles activas del docente
      const teacherSessions = await this.prisma.userSession.findMany({
        where: {
          userId: payload.responsibleTeacherId,
          fcmToken: { not: null },
        },
        select: { fcmToken: true },
      });

      const tokens = teacherSessions
        .map((s) => s.fcmToken)
        .filter((t): t is string => !!t);

      if (tokens.length > 0) {
        await this.firebaseService.sendMulticastNotification(
          tokens,
          '⏰ Asistencia Pendiente de Registro',
          `No has registrado la asistencia para ${payload.subjectName} en ${payload.classroomName} (${payload.periodName}).`,
          {
            type: 'UNREGISTERED_ATTENDANCE_ALERT',
            classroomId: payload.classroomId,
            classPeriodId: payload.classPeriodId,
            date: payload.date.toISOString
              ? payload.date.toISOString().split('T')[0]
              : String(payload.date),
          },
        );
      }
    } catch (error) {
      this.logger.error(
        `Error enviando alerta de periodo no registrado al docente ${payload.responsibleTeacherId}`,
        error,
      );
    }
  }

  // La lógica que extrajimos del servicio original:
  private async processSmartNotification(
    enrollmentId: string,
    status: AttendanceStatus,
    scanTime: Date,
    institution: any,
  ) {
    let shouldNotify = false;

    const frequency =
      institution?.notificationFrequency || NotificationFrequency.ALERTS_ONLY;

    switch (frequency) {
      case NotificationFrequency.PER_CLASS:
        shouldNotify = true;
        break;
      case NotificationFrequency.ALERTS_ONLY:
        if (
          status === AttendanceStatus.LATE ||
          status === AttendanceStatus.ABSENT
        ) {
          shouldNotify = true;
        }
        break;
      case NotificationFrequency.ENTRY_EXIT:
        const dateOnly = new Date(scanTime.toISOString().split('T')[0]);
        const recordsToday = await this.prisma.attendanceRecord.count({
          where: { enrollmentId, date: dateOnly },
        });
        if (recordsToday <= 1) shouldNotify = true;
        break;
      default:
        if (
          status === AttendanceStatus.LATE ||
          status === AttendanceStatus.ABSENT
        ) {
          shouldNotify = true;
        }
        break;
    }

    if (!shouldNotify) return;

    const enrollment = await this.prisma.enrollment.findUnique({
      where: { id: enrollmentId },
      include: {
        student: {
          include: {
            guardians: {
              include: {
                guardian: {
                  include: {
                    user: {
                      include: {
                        sessions: {
                          where: { fcmToken: { not: null } },
                          select: { fcmToken: true },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!enrollment || !enrollment.student.guardians) return;

    const fcmTokens = new Set<string>();
    enrollment.student.guardians.forEach((g: any) => {
      g.guardian.user?.sessions?.forEach((s: { fcmToken?: string | null }) => {
        if (s.fcmToken) fcmTokens.add(s.fcmToken);
      });
    });

    const tokensArray = Array.from(fcmTokens);
    if (tokensArray.length === 0) return;

    const firstName = enrollment.student.names.split(' ')[0];
    const timeStr = scanTime.toLocaleTimeString('es-BO', {
      hour: '2-digit',
      minute: '2-digit',
    });

    let title = 'Control de Ingreso 🏫';
    let body = `${firstName} ha marcado asistencia a las ${timeStr}.`;

    if (status === AttendanceStatus.LATE) {
      title = 'Aviso de Atraso ⏰';
      body = `${firstName} ingresó con atraso a las ${timeStr}.`;
    } else if (status === AttendanceStatus.ABSENT) {
      title = 'Aviso de Inasistencia ⚠️';
      body = `${firstName} ha sido marcado como Ausente a las ${timeStr}.`;
    }

    await this.firebaseService.sendMulticastNotification(
      tokensArray,
      title,
      body,
      {
        type: 'ATTENDANCE_UPDATE',
        status: status,
      },
    );
  }
}
