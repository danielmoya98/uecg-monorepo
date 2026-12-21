import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AttendanceStatus } from '../../prisma/generated/client';
import { ATTENDANCE_GRACE_MINUTES, TAKEN_BY_TEACHER, blockPeriodName, groupBlocks } from './class-blocks';
import { classifyDay } from './day-status';
import { CalendarSeasonsService } from '../calendar-seasons/calendar-seasons.service';

const MAX_LIST = 50;

export interface TodayPeriodAlert {
  classroomId: string;
  classroom: string;
  period: string;
  subject: string;
  teacher: string;
  endTime: string;
}

export interface TodayStudentCase {
  studentId: string;
  name: string;
  classroom: string;
  detail: string;
}

/**
 * Resumen del día para Dirección. Cuenta ESTUDIANTES (no registros) porque la
 * asistencia se toma por periodo: un alumno ausente todo el día genera un
 * registro por cada periodo.
 *
 * Las categorías son excluyentes (suman withRecords) y salen de classifyDay().
 */
@Injectable()
export class AttendanceTodayService {
  constructor(
    private prisma: PrismaService,
    private seasons: CalendarSeasonsService,
  ) {}

  /** Fecha y hora actuales en Bolivia (America/La_Paz). */
  private boliviaNow(): { dateOnly: Date; iso: string; dayOfWeek: number; minutes: number } {
    const now = new Date();
    const iso = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/La_Paz',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(now); // YYYY-MM-DD
    const [h, m] = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'America/La_Paz',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    })
      .format(now)
      .split(':')
      .map(Number);
    const dateOnly = new Date(`${iso}T00:00:00.000Z`);
    return { dateOnly, iso, dayOfWeek: dateOnly.getUTCDay(), minutes: h * 60 + m };
  }

  private toMinutes(hhmm: string): number {
    const [h, m] = hhmm.split(':').map(Number);
    return h * 60 + m;
  }

  async getTodaySummary() {
    const { dateOnly, iso, dayOfWeek, minutes: nowMinutes } = this.boliviaNow();

    const activeYear = await this.prisma.academicYear.findFirst({
      where: { status: 'ACTIVE' },
      select: { id: true },
    });
    if (!activeYear) {
      return { date: iso, noActiveYear: true };
    }

    const holiday = await this.prisma.holiday.findFirst({
      where: {
        date: dateOnly,
        OR: [{ academicYearId: activeYear.id }, { academicYearId: null }],
      },
      select: { name: true },
    });
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
    if (holiday || isWeekend) {
      return {
        date: iso,
        nonSchoolDay: true,
        reason: holiday?.name ?? 'Fin de semana',
      };
    }

    // Descanso pedagógico / suspensión general: no hay clases que controlar.
    const day = await this.seasons.forDay(iso);
    const closure = day.closure();
    if (closure) {
      return { date: iso, nonSchoolDay: true, reason: closure.name, season: closure };
    }

    const [slots, periods, enrollments, records] = await Promise.all([
      this.prisma.scheduleSlot.findMany({
        where: {
          dayOfWeek,
          classPeriod: { isBreak: false, isActive: true },
          classroom: { academicYearId: activeYear.id },
        },
        include: {
          classPeriod: true,
          classroom: { select: { id: true, grade: true, section: true, level: true } },
          teacherAssignment: {
            select: {
              subject: { select: { name: true } },
              teacher: { select: { fullName: true } },
            },
          },
        },
      }),
      this.prisma.classPeriod.findMany({
        where: { isBreak: false, isActive: true },
        select: { id: true, shift: true },
        orderBy: { order: 'asc' },
      }),
      this.prisma.enrollment.findMany({
        where: { status: 'INSCRITO', academicYearId: activeYear.id },
        select: {
          id: true,
          classroomId: true,
          student: {
            select: { id: true, names: true, lastNamePaterno: true, lastNameMaterno: true },
          },
        },
      }),
      this.prisma.attendanceRecord.findMany({
        where: { date: dateOnly, enrollment: { academicYearId: activeYear.id } },
        select: {
          enrollmentId: true,
          classPeriodId: true,
          status: true,
          method: true,
          classPeriod: { select: { order: true, name: true } },
        },
      }),
    ]);

    // ── Clases del día: terminadas / sin registrar ───────────────────────
    // Los periodos seguidos de la misma materia son una sola clase, y cuenta como
    // registrada si se pasó lista a ALGÚN alumno en alguno de ellos.
    const enrollmentClassroom = new Map(enrollments.map((e) => [e.id, e.classroomId]));
    const registeredSlot = new Set<string>();
    for (const r of records) {
      if (r.method === TAKEN_BY_TEACHER.method.not || r.status === TAKEN_BY_TEACHER.status.not) continue;
      const cid = enrollmentClassroom.get(r.enrollmentId);
      if (cid) registeredSlot.add(`${cid}|${r.classPeriodId}`);
    }

    const classroomLabel = (c: { grade: unknown; section: string; level: unknown }) =>
      `${String(c.grade)} "${c.section}" - ${String(c.level)}`;

    let periodsEnded = 0;
    let periodsRegistered = 0;
    let periodsInProgress = 0;
    const unregistered: TodayPeriodAlert[] = [];

    const blocks = groupBlocks(slots, periods);
    for (const block of blocks) {
      const [slot] = block;
      if (day.closure(slot.classPeriod.shift)) continue; // suspensión solo de ese turno
      // Horario de invierno: horas propias de la temporada vigente para ese turno.
      const { endTime } = day.time(block[block.length - 1].classPeriod);
      const start = this.toMinutes(day.time(slot.classPeriod).startTime);
      const end = this.toMinutes(endTime);
      const isRegistered = block.some((s) => registeredSlot.has(`${s.classroomId}|${s.classPeriodId}`));

      if (nowMinutes >= start && nowMinutes < end) periodsInProgress++;
      if (nowMinutes < end) {
        if (isRegistered) periodsRegistered++;
        continue;
      }
      periodsEnded++;
      if (isRegistered) {
        periodsRegistered++;
      } else if (nowMinutes >= end + ATTENDANCE_GRACE_MINUTES) {
        unregistered.push({
          classroomId: slot.classroomId,
          classroom: classroomLabel(slot.classroom),
          period: blockPeriodName(block),
          subject: slot.teacherAssignment?.subject?.name ?? 'Materia',
          teacher: slot.teacherAssignment?.teacher?.fullName ?? 'Docente',
          endTime,
        });
      }
    }
    unregistered.sort((a, b) => a.endTime.localeCompare(b.endTime));

    // ── Estado del día por estudiante ────────────────────────────────────
    const byEnrollment = new Map<string, typeof records>();
    for (const r of records) {
      const list = byEnrollment.get(r.enrollmentId);
      if (list) list.push(r);
      else byEnrollment.set(r.enrollmentId, [r]);
    }

    const classroomMeta = new Map(
      slots.map((s) => [s.classroomId, classroomLabel(s.classroom)]),
    );
    const perClassroom = new Map<
      string,
      { label: string; students: number; absent: number; late: number }
    >();
    for (const e of enrollments) {
      const label = classroomMeta.get(e.classroomId);
      if (!label) continue; // aula sin clases hoy
      const row = perClassroom.get(e.classroomId) ?? {
        label,
        students: 0,
        absent: 0,
        late: 0,
      };
      row.students++;
      perClassroom.set(e.classroomId, row);
    }

    const totals = {
      students: enrollments.length,
      withRecords: 0,
      fullyPresent: 0,
      absentDay: 0,
      partialAbsence: 0,
      escapes: 0,
      late: 0,
      justified: 0,
    };
    const escapeCases: TodayStudentCase[] = [];

    for (const e of enrollments) {
      const recs = byEnrollment.get(e.id) ?? [];
      const day = classifyDay(
        recs.map((r) => ({ status: r.status, order: r.classPeriod.order })),
      );
      if (!day) continue;
      totals.withRecords++;

      const row = perClassroom.get(e.classroomId);
      if (day === 'EXCUSED') totals.justified++;
      else if (day === 'PRESENT') totals.fullyPresent++;
      else if (day === 'LATE') {
        totals.late++;
        if (row) row.late++;
      } else {
        if (row) row.absent++;
        if (day === 'ABSENT') totals.absentDay++;
        else if (day === 'PARTIAL') totals.partialAbsence++;
        else {
          totals.escapes++;
          if (escapeCases.length < MAX_LIST) {
            const sorted = recs
              .slice()
              .sort((x, y) => x.classPeriod.order - y.classPeriod.order)
              .filter((r) => r.status !== AttendanceStatus.EXCUSED);
            const firstOk = sorted.find((r) => r.status !== AttendanceStatus.ABSENT)!;
            const laterAbsent = sorted.find(
              (r) =>
                r.status === AttendanceStatus.ABSENT &&
                r.classPeriod.order > firstOk.classPeriod.order,
            )!;
            const name =
              `${e.student.lastNamePaterno ?? ''} ${e.student.lastNameMaterno ?? ''} ${e.student.names}`
                .replace(/\s+/g, ' ')
                .trim();
            escapeCases.push({
              studentId: e.student.id,
              name,
              classroom: classroomMeta.get(e.classroomId) ?? '',
              detail: `Presente en ${firstOk.classPeriod.name}, ausente en ${laterAbsent.classPeriod.name}`,
            });
          }
        }
      }
    }

    return {
      date: iso,
      periods: {
        total: blocks.length,
        ended: periodsEnded,
        inProgress: periodsInProgress,
        registered: periodsRegistered,
        unregisteredCount: unregistered.length,
      },
      students: totals,
      unregistered: unregistered.slice(0, MAX_LIST),
      escapes: escapeCases,
      classrooms: Array.from(perClassroom.entries())
        .map(([classroomId, v]) => ({ classroomId, ...v }))
        .sort((a, b) => a.label.localeCompare(b.label)),
    };
  }
}
