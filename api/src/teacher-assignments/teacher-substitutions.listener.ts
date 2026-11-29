import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { PrismaService } from '../prisma/prisma.service';
import { SystemNotificationsService } from '../system-notifications/system-notifications.service';
import type { SubstitutionEvent } from './teacher-substitutions.service';
import { shortDay } from './substitution-coverage';

const GRADE: Record<string, string> = {
  PRIMERO: '1ro', SEGUNDO: '2do', TERCERO: '3ro', CUARTO: '4to', QUINTO: '5to', SEXTO: '6to',
};

/** Avisa al suplente y al titular cuando Dirección registra o cancela una suplencia. */
@Injectable()
export class TeacherSubstitutionsListener {
  private readonly logger = new Logger(TeacherSubstitutionsListener.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: SystemNotificationsService,
  ) {}

  private async load(id: string) {
    return this.prisma.teacherSubstitution.findUnique({
      where: { id },
      include: {
        teacherAssignment: {
          include: {
            subject: { select: { name: true } },
            classroom: { select: { grade: true, section: true, level: true } },
          },
        },
        originalTeacher: { select: { id: true, fullName: true, status: true } },
        substituteTeacher: { select: { id: true, fullName: true, status: true } },
      },
    });
  }

  private describe(s: NonNullable<Awaited<ReturnType<TeacherSubstitutionsListener['load']>>>) {
    const c = s.teacherAssignment.classroom;
    const course = `${GRADE[c.grade] ?? c.grade} "${c.section}" ${c.level === 'SECUNDARIA' ? 'Sec.' : 'Prim.'}`;
    const range =
      s.startDate.getTime() === s.endDate.getTime()
        ? `el ${shortDay(s.startDate)}`
        : `del ${shortDay(s.startDate)} al ${shortDay(s.endDate)}`;
    return { subject: s.teacherAssignment.subject.name, course, range };
  }

  @OnEvent('teacher.substitution.created', { async: true })
  async onCreated(e: SubstitutionEvent) {
    await this.notify(e, 'created');
  }

  @OnEvent('teacher.substitution.cancelled', { async: true })
  async onCancelled(e: SubstitutionEvent) {
    await this.notify(e, 'cancelled');
  }

  private async notify(e: SubstitutionEvent, kind: 'created' | 'cancelled') {
    try {
      const s = await this.load(e.substitutionId);
      if (!s) return;
      const { subject, course, range } = this.describe(s);
      const metadata = { type: 'TEACHER_SUBSTITUTION', substitutionId: s.id, status: s.status };
      const jobs: Promise<unknown>[] = [];

      if (s.substituteTeacher.status === 'ACTIVE') {
        jobs.push(
          this.notifications.createNotification(s.substituteTeacher.id, {
            type: kind === 'created' ? 'ACTION_REQUIRED' : 'INFO',
            title: kind === 'created' ? `Suplencia: ${subject} · ${course}` : `Suplencia cancelada: ${subject} · ${course}`,
            message:
              kind === 'created'
                ? `Cubres a ${s.originalTeacher.fullName} ${range}. La clase aparece en tu horario y en Asistencia.`
                : `Ya no cubres a ${s.originalTeacher.fullName} ${range}.`,
            metadata,
          } as any),
        );
      }
      if (s.originalTeacher.status === 'ACTIVE') {
        jobs.push(
          this.notifications.createNotification(s.originalTeacher.id, {
            type: 'INFO',
            title: kind === 'created' ? `Te cubren en ${subject} · ${course}` : `Vuelves a ${subject} · ${course}`,
            message:
              kind === 'created'
                ? `${s.substituteTeacher.fullName} toma tus clases ${range}, incluida la asistencia.`
                : `Dirección canceló la suplencia de ${s.substituteTeacher.fullName} ${range}.`,
            metadata,
          } as any),
        );
      }
      await Promise.allSettled(jobs);
    } catch (error) {
      this.logger.error(`Aviso de suplencia (${e.substitutionId}) no enviado`, error as Error);
    }
  }
}
