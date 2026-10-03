import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { FirebaseService } from '../firebase/firebase.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  AttendanceStatus,
  NotificationFrequency,
} from '../../prisma/generated/client';

@Injectable()
export class AttendanceListener {
  private readonly logger = new Logger(AttendanceListener.name);

  constructor(
    private firebaseService: FirebaseService,
    private prisma: PrismaService,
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
