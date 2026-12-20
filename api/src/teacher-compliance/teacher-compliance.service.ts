import { Injectable } from "@nestjs/common";
import type { Shift } from "../../prisma/generated/client";
import { PrismaService } from "../prisma/prisma.service";
import {
  CalendarSeasonsService,
  fromIso,
  todayInBolivia,
  toIso,
  type DaySeasons,
} from "../calendar-seasons/calendar-seasons.service";
import { coveringOn } from "../teacher-assignments/substitution-coverage";

const DAY_MS = 86_400_000;
/** Días de calendario que se revisan, contando hoy. */
export const WINDOW_DAYS = 14;
/** Margen tras terminar la clase: el mismo del aviso automático al docente. */
const GRACE_MINUTES = 15;

const CLASSROOM = {
  select: { id: true, level: true, grade: true, section: true },
} as const;

interface ClassroomRef {
  id: string;
  level: string;
  grade: string;
  section: string;
}

export interface MissedClass {
  date: string;
  startTime: string;
  endTime: string;
  subject: string;
  classroom: ClassroomRef;
}

export interface PendingGrades {
  assignmentId: string;
  subject: string;
  classroom: ClassroomRef;
  /** Estudiantes sin nota publicada; `drafts` ya la tienen en borrador. */
  missing: number;
  drafts: number;
  total: number;
  /** Venció el trimestre y no hay prórroga vigente. */
  overdue: boolean;
  extendedUntil: Date | null;
}

export interface TeacherCompliance {
  teacherId: string;
  fullName: string;
  attendance: {
    expected: number;
    missed: MissedClass[];
    todayExpected: number;
    todayMissed: number;
  };
  grades: { expected: number; published: number; pending: PendingGrades[] };
}

const minutes = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

interface Slot {
  dayOfWeek: number;
  classroomId: string;
  teacherAssignmentId: string;
  classPeriod: {
    id: string;
    shift: Shift;
    startTime: string;
    endTime: string;
  };
}

/**
 * Une los periodos seguidos de la misma materia y curso: la asistencia se toma
 * una vez por bloque. El recreo no lo corta; otra materia en medio, sí.
 */
export function groupBlocks(
  slots: Slot[],
  periods: { id: string; shift: Shift }[],
) {
  const position = new Map<string, number>();
  const perShift = new Map<Shift, number>();
  for (const p of periods) {
    const n = perShift.get(p.shift) ?? 0;
    position.set(p.id, n);
    perShift.set(p.shift, n + 1);
  }
  const at = (p: Slot["classPeriod"]) => position.get(p.id) ?? -1;

  const blocks: (Omit<Slot, "classPeriod"> & {
    periods: Slot["classPeriod"][];
  })[] = [];
  const open = new Map<string, (typeof blocks)[number]>();
  for (const { classPeriod, ...slot } of [...slots].sort(
    (a, b) => at(a.classPeriod) - at(b.classPeriod),
  )) {
    const key = `${slot.dayOfWeek}|${slot.classroomId}|${slot.teacherAssignmentId}|${classPeriod.shift}`;
    const block = open.get(key);
    if (
      block &&
      at(block.periods[block.periods.length - 1]) === at(classPeriod) - 1
    ) {
      block.periods.push(classPeriod);
      continue;
    }
    const started = { ...slot, periods: [classPeriod] };
    blocks.push(started);
    open.set(key, started);
  }
  return blocks;
}

/** Hora actual en Bolivia, en minutos desde medianoche. */
const nowInBolivia = () =>
  minutes(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "America/La_Paz",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).format(new Date()),
  );

/** Qué docentes tienen clases sin asistencia o notas atrasadas en la gestión activa. */
@Injectable()
export class TeacherComplianceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly seasons: CalendarSeasonsService,
  ) {}

  async list() {
    const date = todayInBolivia();
    const today = fromIso(date);
    const year = await this.prisma.academicYear.findFirst({
      where: { status: "ACTIVE" },
      select: {
        id: true,
        startDate: true,
        endDate: true,
        trimesters: { orderBy: { order: "asc" } },
      },
    });
    if (!year)
      return {
        date,
        windowDays: WINDOW_DAYS,
        noClassesToday: "No hay una gestión activa",
        trimester: null,
        teachers: [],
      };

    const [assignments, substitutions, enrolled] = await Promise.all([
      this.prisma.teacherAssignment.findMany({
        where: { classroom: { academicYearId: year.id } },
        select: {
          id: true,
          teacherId: true,
          createdAt: true,
          teacher: { select: { fullName: true } },
          subject: { select: { name: true } },
          classroom: CLASSROOM,
        },
      }),
      this.prisma.teacherSubstitution.findMany({
        where: {
          status: { not: "CANCELLED" },
          teacherAssignment: { classroom: { academicYearId: year.id } },
          startDate: { lte: today },
          endDate: { gte: new Date(today.getTime() - WINDOW_DAYS * DAY_MS) },
        },
        select: {
          teacherAssignmentId: true,
          startDate: true,
          endDate: true,
          substituteTeacher: { select: { id: true, fullName: true } },
        },
      }),
      this.prisma.enrollment.groupBy({
        by: ["classroomId"],
        where: { academicYearId: year.id, status: "INSCRITO" },
        _count: { _all: true },
      }),
    ]);
    const students = new Map(
      enrolled.map((e) => [e.classroomId, e._count._all]),
    );
    const byId = new Map(assignments.map((a) => [a.id, a]));

    const teachers = new Map<string, TeacherCompliance>();
    /** Quien responde por la materia ese día: el suplente mientras dure la suplencia. */
    const responsible = (
      assignment: (typeof assignments)[number],
      on: Date,
    ) => {
      const cover = coveringOn(
        substitutions,
        assignment.id,
        on,
      )?.substituteTeacher;
      const id = cover?.id ?? assignment.teacherId;
      const found = teachers.get(id) ?? {
        teacherId: id,
        fullName: cover?.fullName ?? assignment.teacher.fullName,
        attendance: {
          expected: 0,
          missed: [],
          todayExpected: 0,
          todayMissed: 0,
        },
        grades: { expected: 0, published: 0, pending: [] },
      };
      teachers.set(id, found);
      return found;
    };
    // Todo docente con carga aparece, aunque no tenga nada pendiente.
    for (const a of assignments)
      if (students.has(a.classroom.id)) responsible(a, today);

    const [days, trimester] = await Promise.all([
      this.schoolDays(year, date),
      this.gradeProgress(
        year.trimesters,
        today,
        (id) => {
          const a = byId.get(id);
          return a &&
            students.has(a.classroom.id) &&
            a.classroom.level !== "INICIAL"
            ? {
                ...a,
                total: students.get(a.classroom.id)!,
                teacher: responsible(a, today),
              }
            : null;
        },
        [...byId.keys()],
      ),
    ]);

    const [slots, periods, taken] = await Promise.all([
      this.prisma.scheduleSlot.findMany({
        where: {
          academicYearId: year.id,
          classPeriod: { isBreak: false, isActive: true },
        },
        select: {
          dayOfWeek: true,
          classroomId: true,
          teacherAssignmentId: true,
          classPeriod: {
            select: {
              id: true,
              shift: true,
              startTime: true,
              endTime: true,
            },
          },
        },
      }),
      this.prisma.classPeriod.findMany({
        where: { isBreak: false, isActive: true },
        select: { id: true, shift: true },
        orderBy: { order: "asc" },
      }),
      this.takenClasses(year.id, days),
    ]);
    const now = nowInBolivia();
    const blocks = groupBlocks(slots, periods);
    for (const { iso, seasons } of days.open) {
      const on = fromIso(iso);
      const isToday = iso === date;
      for (const block of blocks) {
        const assignment = byId.get(block.teacherAssignmentId);
        const first = block.periods[0];
        const last = block.periods[block.periods.length - 1];
        if (
          !assignment ||
          block.dayOfWeek !== on.getUTCDay() ||
          !students.has(block.classroomId) ||
          seasons.closure(first.shift) ||
          // La materia todavía no estaba asignada ese día.
          todayInBolivia(assignment.createdAt) > iso ||
          // Nadie del turno tomó asistencia: seguramente no hubo clases y falta cargarlo.
          (!isToday && !taken.shifts.has(`${iso}|${first.shift}`))
        )
          continue;
        const { startTime } = seasons.time(first);
        const { endTime } = seasons.time(last);
        if (isToday && now < minutes(endTime) + GRACE_MINUTES) continue;

        const { attendance } = responsible(assignment, on);
        attendance.expected++;
        if (isToday) attendance.todayExpected++;
        if (
          block.periods.some((p) =>
            taken.classes.has(`${iso}|${block.classroomId}|${p.id}`),
          )
        )
          continue;
        if (isToday) attendance.todayMissed++;
        attendance.missed.push({
          date: iso,
          startTime,
          endTime,
          subject: assignment.subject.name,
          classroom: assignment.classroom,
        });
      }
    }

    const list = [...teachers.values()];
    for (const t of list) {
      t.attendance.missed.sort(
        (a, b) =>
          b.date.localeCompare(a.date) ||
          a.startTime.localeCompare(b.startTime),
      );
      t.grades.pending.sort(
        (a, b) =>
          Number(b.overdue) - Number(a.overdue) || b.missing - a.missing,
      );
    }
    return {
      date,
      windowDays: WINDOW_DAYS,
      noClassesToday: days.noClassesToday,
      trimester,
      teachers: list.sort((a, b) => a.fullName.localeCompare(b.fullName, "es")),
    };
  }

  /** Días con clases de la ventana, y por qué no las hay hoy. */
  private async schoolDays(
    year: { id: string; startDate: Date; endDate: Date },
    date: string,
  ) {
    const today = fromIso(date);
    const from = new Date(today.getTime() - (WINDOW_DAYS - 1) * DAY_MS);
    const holidays = await this.prisma.holiday.findMany({
      where: {
        AND: [
          { OR: [{ academicYearId: year.id }, { academicYearId: null }] },
          {
            OR: [{ date: { gte: from, lte: today } }, { isRecurring: true }],
          },
        ],
      },
      select: { name: true, date: true, isRecurring: true },
    });
    const open: { iso: string; seasons: DaySeasons }[] = [];
    let noClassesToday: string | null = null;
    for (let i = WINDOW_DAYS - 1; i >= 0; i--) {
      const day = new Date(today.getTime() - i * DAY_MS);
      const iso = toIso(day);
      const seasons = await this.seasons.forDay(iso);
      const holiday = holidays.find((h) => {
        const on = toIso(h.date);
        return on === iso || (h.isRecurring && on.slice(5) === iso.slice(5));
      });
      const reason =
        day < year.startDate || day > year.endDate
          ? "Fuera del período de clases"
          : [0, 6].includes(day.getUTCDay())
            ? "Fin de semana"
            : (holiday?.name ?? seasons.closure()?.name ?? null);
      if (!reason) open.push({ iso, seasons });
      if (i === 0) noClassesToday = reason;
    }
    return { open, noClassesToday };
  }

  /** Clases con asistencia. Ni las faltas automáticas ni las licencias prueban que se haya tomado. */
  private async takenClasses(
    academicYearId: string,
    { open }: { open: { iso: string }[] },
  ) {
    const rows = open.length
      ? await this.prisma.$queryRaw<
          { date: Date; classroomId: string; periodId: string; shift: string }[]
        >`
        SELECT DISTINCT r."date", e."classroomId", r."class_period_id" AS "periodId", p."shift"::text AS "shift"
        FROM "attendance_records" r
        JOIN "Enrollment" e ON e."id" = r."enrollment_id"
        JOIN "class_periods" p ON p."id" = r."class_period_id"
        WHERE e."academicYearId" = ${academicYearId}
          AND r."date" >= ${fromIso(open[0].iso)} AND r."date" <= ${fromIso(open[open.length - 1].iso)}
          AND r."method" <> 'SYSTEM_AUTO' AND r."status" <> 'EXCUSED'`
      : [];
    return {
      classes: new Set(
        rows.map((r) => `${toIso(r.date)}|${r.classroomId}|${r.periodId}`),
      ),
      shifts: new Set(rows.map((r) => `${toIso(r.date)}|${r.shift}`)),
    };
  }

  /** Notas del trimestre abierto o, si no hay, del último que empezó. */
  private async gradeProgress(
    trimesters: {
      id: string;
      name: string;
      startDate: Date;
      endDate: Date;
      isOpen: boolean;
    }[],
    today: Date,
    find: (assignmentId: string) => {
      id: string;
      teacherId: string;
      subject: { name: string };
      classroom: ClassroomRef;
      total: number;
      teacher: TeacherCompliance;
    } | null,
    assignmentIds: string[],
  ) {
    const trimester =
      trimesters.find((t) => t.isOpen) ??
      trimesters.filter((t) => t.startDate <= today).at(-1);
    if (!trimester) return null;
    const [counts, extensions] = await Promise.all([
      this.prisma.grade.groupBy({
        by: ["teacherAssignmentId", "status"],
        where: {
          trimesterId: trimester.id,
          finalScore: { not: null },
          enrollment: { status: "INSCRITO" },
        },
        _count: { _all: true },
      }),
      this.prisma.gradeSubmissionExtension.findMany({
        where: {
          trimesterId: trimester.id,
          status: "ACTIVE",
          expiresAt: { gt: new Date() },
        },
        select: { teacherId: true, teacherAssignmentId: true, expiresAt: true },
        orderBy: { expiresAt: "desc" },
      }),
    ]);
    const ended = trimester.endDate < today || !trimester.isOpen;
    for (const id of assignmentIds) {
      const a = find(id);
      if (!a) continue;
      let drafts = 0;
      let published = 0;
      for (const c of counts) {
        if (c.teacherAssignmentId !== id) continue;
        if (c.status === "DRAFT") drafts += c._count._all;
        else published += c._count._all;
      }
      a.teacher.grades.expected += a.total;
      a.teacher.grades.published += published;
      if (published >= a.total) continue;
      const extendedUntil =
        extensions.find(
          (e) =>
            e.teacherId === a.teacher.teacherId &&
            (!e.teacherAssignmentId || e.teacherAssignmentId === id),
        )?.expiresAt ?? null;
      a.teacher.grades.pending.push({
        assignmentId: id,
        subject: a.subject.name,
        classroom: a.classroom,
        missing: a.total - published,
        drafts,
        total: a.total,
        overdue: ended && !extendedUntil,
        extendedUntil,
      });
    }
    return { name: trimester.name, endDate: toIso(trimester.endDate), ended };
  }
}
