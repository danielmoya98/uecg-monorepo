import { Injectable } from "@nestjs/common";
import { AttendanceService } from "../attendance/attendance.service";
import { TAKEN_BY_TEACHER } from "../attendance/class-blocks";
import type { AuthenticatedUser } from "../auth/interfaces/authenticated-user.interface";
import {
  CalendarSeasonsService,
  fromIso,
  todayInBolivia,
  toIso,
} from "../calendar-seasons/calendar-seasons.service";
import { holidayOn } from "../calendar-seasons/holidays";
import { TeacherRiskService } from "../early-alerts/teacher-risk.service";
import { PrismaService } from "../prisma/prisma.service";
import { TeacherComplianceService } from "../teacher-compliance/teacher-compliance.service";

const DAY_MS = 86_400_000;
/** Hasta cuántos días adelante se busca la próxima clase. */
const LOOKAHEAD_DAYS = 14;

/** Hora de Bolivia como «HH:mm», comparable con las horas del horario. */
const timeInBolivia = () =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone: "America/La_Paz",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date());

/** «Mi día»: las clases de hoy de un docente y lo que tiene pendiente. */
@Injectable()
export class TeacherDayService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly attendance: AttendanceService,
    private readonly compliance: TeacherComplianceService,
    private readonly risk: TeacherRiskService,
    private readonly seasons: CalendarSeasonsService,
  ) {}

  async get(user: AuthenticatedUser) {
    const date = todayInBolivia();
    const now = timeInBolivia();
    // Los mismos números que ve Dirección en «Cumplimiento docente».
    const [compliance, risk] = await Promise.all([
      this.compliance.list(),
      this.risk.list(user.userId),
    ]);
    const mine = compliance.teachers.find((t) => t.teacherId === user.userId);

    const blocks = compliance.noClassesToday
      ? []
      : await this.attendance.getDailySchedule(date, user);
    const taken = await this.takenPeriods(date, blocks);
    const classes = blocks.map((b) => {
      const status =
        b.endTime <= now ? "DONE" : b.startTime <= now ? "NOW" : "UPCOMING";
      const isTaken = b.classPeriodIds.some((p: string) =>
        taken.has(`${b.classroomId}|${p}`),
      );
      return {
        ...b,
        status,
        attendance: b.coveredBy
          ? "COVERED"
          : isTaken
            ? "TAKEN"
            : status === "UPCOMING"
              ? "UPCOMING"
              : "PENDING",
      };
    });

    return {
      date,
      noClassesToday: compliance.noClassesToday,
      classes,
      /** Primera clase de otro día, cuando hoy ya no queda ninguna. */
      next: classes.some((c) => c.status !== "DONE" && !c.coveredBy)
        ? null
        : await this.nextClass(date, user),
      /** Clases de días anteriores en las que nadie pasó lista. */
      missedAttendance:
        mine?.attendance.missed.filter((m) => m.date !== date) ?? [],
      windowDays: compliance.windowDays,
      trimester: compliance.trimester,
      pendingGrades: mine?.grades.pending ?? [],
      atRisk: {
        total: risk.students.length,
        urgent: risk.students.filter((s) => s.level === "URGENT").length,
      },
    };
  }

  private async takenPeriods(
    date: string,
    blocks: { classroomId: string; classPeriodIds: string[] }[],
  ) {
    if (!blocks.length) return new Set<string>();
    const rows = await this.prisma.attendanceRecord.findMany({
      where: {
        date: fromIso(date),
        ...TAKEN_BY_TEACHER,
        classPeriodId: { in: blocks.flatMap((b) => b.classPeriodIds) },
        enrollment: { classroomId: { in: blocks.map((b) => b.classroomId) } },
      },
      select: {
        classPeriodId: true,
        enrollment: { select: { classroomId: true } },
      },
    });
    return new Set(
      rows.map((r) => `${r.enrollment.classroomId}|${r.classPeriodId}`),
    );
  }

  private async nextClass(date: string, user: AuthenticatedUser) {
    const year = await this.prisma.academicYear.findFirst({
      where: { status: "ACTIVE" },
      select: { id: true, startDate: true, endDate: true },
    });
    if (!year) return null;
    for (let i = 1; i <= LOOKAHEAD_DAYS; i++) {
      const day = new Date(fromIso(date).getTime() + i * DAY_MS);
      if (day > year.endDate) return null;
      if (day < year.startDate || [0, 6].includes(day.getUTCDay())) continue;
      const iso = toIso(day);
      if ((await this.seasons.forDay(iso)).closure()) continue;
      if (await holidayOn(this.prisma, day, year.id)) continue;
      const block = (await this.attendance.getDailySchedule(iso, user)).find(
        (b) => !b.coveredBy,
      );
      if (block) return { ...block, date: iso };
    }
    return null;
  }
}
