import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { PrismaService } from '../prisma/prisma.service';
import { SystemNotificationsService } from '../system-notifications/system-notifications.service';

const ACTIVE_ENROLLMENT = ['INSCRITO', 'OBSERVADO', 'REVISION_SIE'] as const;
const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

/** "jue 3 dic" a partir de una fecha @db.Date (medianoche UTC). */
export function shortDate(d: Date): string {
  const days = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
  return `${days[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}

export interface ActivityCreatedEvent {
  itemId: string;
  classroomId: string;
  subjectName: string;
  title: string;
  dueDate: Date | null;
  /** Copiadas junto con esta: todas van en un solo aviso. */
  others?: number;
}

export interface NotDeliveredEvent {
  itemId: string;
  enrollmentIds: string[];
  subjectName: string;
  title: string;
}

/**
 * Avisos del cuaderno pedagógico (bandeja + push):
 * - actividad nueva → estudiantes del curso;
 * - "no entregó" → tutores del estudiante (una sola vez por actividad).
 */
@Injectable()
export class ContinuousAssessmentListener {
  private readonly logger = new Logger(ContinuousAssessmentListener.name);

  constructor(
    private prisma: PrismaService,
    private notifications: SystemNotificationsService,
  ) {}

  @OnEvent('grades.continuous.activity.created', { async: true })
  async onActivityCreated(e: ActivityCreatedEvent) {
    try {
      const students = await this.prisma.user.findMany({
        where: {
          status: 'ACTIVE',
          student: {
            enrollments: {
              some: {
                classroomId: e.classroomId,
                status: { in: [...ACTIVE_ENROLLMENT] },
              },
            },
          },
        },
        select: { id: true },
      });
      const due = e.dueDate ? ` — entrega el ${shortDate(new Date(e.dueDate))}` : '';
      const many = !!e.others;
      const title = many ? `${e.others! + 1} actividades nuevas de ${e.subjectName}` : `Nueva actividad de ${e.subjectName}`;
      const message = many
        ? `${e.title} y ${e.others} más. Revisa las fechas de entrega en «Mis actividades».`
        : `${e.title}${due}.`;
      await Promise.allSettled(
        students.map((u) =>
          this.notifications.createNotification(u.id, {
            type: 'INFO',
            title,
            message,
            metadata: { type: 'CONTINUOUS_ACTIVITY_CREATED', itemId: e.itemId },
          } as any),
        ),
      );
    } catch (error) {
      this.logger.error(`Aviso de actividad ${e.itemId} no enviado`, error as Error);
    }
  }

  @OnEvent('grades.continuous.not-delivered', { async: true })
  async onNotDelivered(e: NotDeliveredEvent) {
    try {
      const enrollments = await this.prisma.enrollment.findMany({
        where: { id: { in: e.enrollmentIds } },
        select: {
          student: {
            select: {
              id: true,
              names: true,
              guardians: { select: { guardian: { select: { user: { select: { id: true, status: true } } } } } },
            },
          },
        },
      });
      const jobs: Promise<unknown>[] = [];
      for (const { student } of enrollments) {
        const firstName = student.names.split(' ')[0];
        for (const g of student.guardians) {
          const user = g.guardian.user;
          if (!user?.id || user.status !== 'ACTIVE') continue;
          jobs.push(
            this.notifications.createNotification(user.id, {
              type: 'WARNING',
              title: `${firstName} no entregó una actividad`,
              message: `${e.subjectName}: ${e.title}. Cuenta como 0 en su nota.`,
              metadata: {
                type: 'CONTINUOUS_NOT_DELIVERED',
                itemId: e.itemId,
                studentId: student.id,
              },
            } as any),
          );
        }
      }
      await Promise.allSettled(jobs);
    } catch (error) {
      this.logger.error(`Aviso de "no entregó" (${e.itemId}) no enviado`, error as Error);
    }
  }
}
