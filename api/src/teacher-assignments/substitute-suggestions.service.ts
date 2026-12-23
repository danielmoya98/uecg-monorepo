import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import {
  DaySeasons,
  todayInBolivia,
  toIso,
} from "../calendar-seasons/calendar-seasons.service";
import { holidaysBetween } from "../calendar-seasons/holidays";
import { PrismaService } from "../prisma/prisma.service";
import type { SubstituteSuggestionsDto } from "./dto/substitute-suggestions.dto";
import { coveringOn, utcDate } from "./substitution-coverage";
import { TEACHING_ROLES } from "./teacher-substitutions.service";

const DAY_MS = 86_400_000;

export interface SubstituteConflict {
  /** 1 = lunes … 7 = domingo. */
  dayOfWeek: number;
  periodName: string;
  /** OWN: su propia clase · COVERING: ya suple a otro · ABSENT: a él lo suplen ese día. */
  reason: "OWN" | "COVERING" | "ABSENT";
  subject: string | null;
  classroom: { grade: string; section: string; level: string } | null;
}

/** Ordena a los docentes según puedan cubrir las clases de una materia en unas fechas. */
@Injectable()
export class SubstituteSuggestionsService {
  constructor(private readonly prisma: PrismaService) {}

  async suggest(dto: SubstituteSuggestionsDto) {
    const today = utcDate(todayInBolivia());
    const start = utcDate(dto.startDate);
    const end = utcDate(dto.endDate);
    if (start > end)
      throw new BadRequestException(
        "La fecha de inicio no puede ser posterior a la fecha de fin.",
      );

    const assignment = await this.prisma.teacherAssignment.findUnique({
      where: { id: dto.teacherAssignmentId },
      select: {
        teacherId: true,
        classroomId: true,
        subject: { select: { name: true } },
        classroom: {
          select: {
            academicYear: {
              select: { id: true, startDate: true, endDate: true },
            },
          },
        },
      },
    });
    if (!assignment)
      throw new NotFoundException("Asignación docente no encontrada.");

    // Solo cuentan los días que quedan de la gestión; lo pasado ya no se cubre.
    const year = assignment.classroom.academicYear;
    const from = new Date(Math.max(+start, +today, +year.startDate));
    const to = new Date(Math.min(+end, +year.endDate));

    const [teachers, slots, subs, holidays, seasons, assignments] =
      await Promise.all([
        this.prisma.user.findMany({
          where: {
            status: "ACTIVE",
            role: { name: { in: TEACHING_ROLES } },
            id: { not: assignment.teacherId },
          },
          select: { id: true, fullName: true },
        }),
        this.prisma.scheduleSlot.findMany({
          where: {
            academicYearId: year.id,
            classPeriod: { isBreak: false, isActive: true },
          },
          select: {
            dayOfWeek: true,
            teacherAssignmentId: true,
            classPeriod: true,
            teacherAssignment: {
              select: { teacherId: true, subject: { select: { name: true } } },
            },
            classroom: { select: { grade: true, section: true, level: true } },
          },
          orderBy: { classPeriod: { order: "asc" } },
        }),
        this.prisma.teacherSubstitution.findMany({
          where: {
            status: "ACTIVE",
            startDate: { lte: to },
            endDate: { gte: from },
          },
          select: {
            teacherAssignmentId: true,
            originalTeacherId: true,
            substituteTeacherId: true,
            startDate: true,
            endDate: true,
          },
        }),
        holidaysBetween(this.prisma, from, to, year.id),
        this.prisma.calendarSeason.findMany({
          where: {
            startDate: { lte: to },
            OR: [{ endDate: null }, { endDate: { gte: from } }],
          },
          include: { periods: true },
          orderBy: { startDate: "asc" },
        }),
        this.prisma.teacherAssignment.findMany({
          where: { classroom: { academicYearId: year.id } },
          select: {
            teacherId: true,
            classroomId: true,
            subject: { select: { name: true } },
          },
        }),
      ]);

    // Los días en que esa materia tiene clase, con todo lo que se dicta en el colegio.
    const closed = new Set(holidays.map((h) => toIso(h.date)));
    const days: {
      dayOfWeek: number;
      absent: Set<string>;
      lessons: ReturnType<typeof timed>[];
      busy: (ReturnType<typeof timed> & {
        teacherId: string;
        covering: boolean;
      })[];
    }[] = [];
    const timed = (slot: (typeof slots)[number], season: DaySeasons) => ({
      ...slot,
      ...season.time(slot.classPeriod),
    });
    for (let t = +from; t <= +to; t += DAY_MS) {
      const date = new Date(t);
      const dayOfWeek = date.getUTCDay() || 7;
      if (closed.has(toIso(date))) continue;
      const season = new DaySeasons(
        toIso(date),
        seasons.filter(
          (s) => s.startDate <= date && (!s.endDate || s.endDate >= date),
        ),
      );
      const open = slots.filter(
        (s) =>
          s.dayOfWeek === dayOfWeek && !season.closure(s.classPeriod.shift),
      );
      const lessons = open.filter(
        (s) => s.teacherAssignmentId === dto.teacherAssignmentId,
      );
      if (!lessons.length) continue;
      days.push({
        dayOfWeek,
        absent: new Set(
          subs
            .filter((s) => s.startDate <= date && s.endDate >= date)
            .map((s) => s.originalTeacherId),
        ),
        lessons: lessons.map((s) => timed(s, season)),
        busy: open.map((s) => {
          const cover = coveringOn(subs, s.teacherAssignmentId, date);
          return {
            ...timed(s, season),
            teacherId:
              cover?.substituteTeacherId ?? s.teacherAssignment.teacherId,
            covering: !!cover,
          };
        }),
      });
    }

    const lessonCount = days.reduce((n, d) => n + d.lessons.length, 0);
    const candidates = teachers.map((teacher) => {
      const conflicts = new Map<string, SubstituteConflict>();
      let busyLessons = 0;
      let maxLoad = 0;
      let daysAtSchool = 0;
      for (const day of days) {
        const mine = day.busy.filter((b) => b.teacherId === teacher.id);
        maxLoad = Math.max(maxLoad, mine.length);
        const shift = day.lessons[0].classPeriod.shift;
        if (mine.some((b) => b.classPeriod.shift === shift)) daysAtSchool++;
        for (const lesson of day.lessons) {
          const absent = day.absent.has(teacher.id);
          // Por hora y no por periodo: un docente puede tener clases en los dos turnos.
          const clash = mine.find(
            (b) => b.startTime < lesson.endTime && b.endTime > lesson.startTime,
          );
          if (!absent && !clash) continue;
          busyLessons++;
          const conflict: SubstituteConflict = {
            dayOfWeek: day.dayOfWeek,
            periodName: lesson.classPeriod.name,
            reason: absent ? "ABSENT" : clash!.covering ? "COVERING" : "OWN",
            subject: absent ? null : clash!.teacherAssignment.subject.name,
            classroom: absent ? null : clash!.classroom,
          };
          // La misma clase se repite cada semana: se dice una vez.
          conflicts.set(JSON.stringify(conflict), conflict);
        }
      }
      const own = assignments.filter((a) => a.teacherId === teacher.id);
      return {
        ...teacher,
        busyLessons,
        conflicts: [...conflicts.values()],
        sameSubject: own.some(
          (a) => a.subject.name === assignment.subject.name,
        ),
        sameClassroom: own.some(
          (a) => a.classroomId === assignment.classroomId,
        ),
        /** Ya tiene clases en ese turno todos esos días: seguramente está en el colegio. */
        atSchool: days.length > 0 && daysAtSchool === days.length,
        maxLoad,
      };
    });

    candidates.sort(
      (a, b) =>
        a.busyLessons - b.busyLessons ||
        Number(b.sameSubject) - Number(a.sameSubject) ||
        Number(b.sameClassroom) - Number(a.sameClassroom) ||
        Number(b.atSchool) - Number(a.atSchool) ||
        a.maxLoad - b.maxLoad ||
        a.fullName.localeCompare(b.fullName, "es"),
    );
    return { lessonDays: days.length, lessonCount, candidates };
  }
}
