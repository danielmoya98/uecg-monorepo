import {
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Prisma } from "../../prisma/generated/client";
import { PrismaService } from "../prisma/prisma.service";
import { classifyDay, type DayStatus } from "../attendance/day-status";
import { SystemPermissions as P } from "../auth/constants/permissions.constant";
import type { AuthenticatedUser } from "../auth/interfaces/authenticated-user.interface";
import { todayInBolivia } from "../calendar-seasons/calendar-seasons.service";
import { CURRENT_ENROLLMENT } from "../common/account-standing";
import {
  ABSENCE_WINDOW_DAYS,
  AlertRules,
  Covered,
  DEFAULT_RULES,
  evaluateStudent,
  isAttended,
  levelOf,
  ReasonType,
  StudentFacts,
} from "./alert-rules";

const DAY_MS = 86_400_000;
const SETTINGS_ID = "default";
/** Si el problema sigue después de este tiempo, la alerta vuelve a la lista. */
const FOLLOW_UP_DAYS = 60;

type DayRecords = { status: string; order: number }[];

export interface AlertSources {
  grades: boolean;
  attendance: boolean;
  conduct: boolean;
}

/** Lo que hace falta de una nota para calcular alertas y promedios. */
export const GRADE_SELECT = {
  enrollmentId: true,
  scoreSer: true,
  scoreSaber: true,
  scoreHacer: true,
  scoreAuto: true,
  totalScore: true,
  finalScore: true,
  status: true,
  trimester: { select: { order: true } },
  teacherAssignment: { select: { subject: { select: { name: true } } } },
} satisfies Prisma.GradeSelect;

@Injectable()
export class EarlyAlertsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Cada quien ve solo los motivos de los datos que su rol ya puede consultar. */
  private sources(user: AuthenticatedUser): AlertSources {
    const has = (...permissions: P[]) =>
      [P.MANAGE_ALL, ...permissions].some((p) => user.permissions.includes(p));
    return {
      grades: has(P.READ_ALL_GRADE),
      attendance: has(P.READ_ALL_ATTENDANCE, P.MANAGE_ALL_ATTENDANCE),
      conduct: has(P.READ_ALL_DISCIPLINE, P.MANAGE_ALL_DISCIPLINE),
    };
  }

  async getRules(): Promise<AlertRules> {
    const saved = await this.prisma.alertSettings.findUnique({
      where: { id: SETTINGS_ID },
    });
    return {
      ...DEFAULT_RULES,
      ...((saved?.rules as Partial<AlertRules> | undefined) ?? {}),
    };
  }

  async updateRules({
    failingSubjects,
    gradeDrop,
    absences,
    seriousFaults,
  }: AlertRules): Promise<AlertRules> {
    const rules = { failingSubjects, gradeDrop, absences, seriousFaults };
    await this.prisma.alertSettings.upsert({
      where: { id: SETTINGS_ID },
      create: { id: SETTINGS_ID, rules },
      update: { rules },
    });
    return rules;
  }

  list(user: AuthenticatedUser, onlyEnrollmentId?: string) {
    return this.evaluate(
      onlyEnrollmentId ? { id: onlyEnrollmentId } : {},
      this.sources(user),
    );
  }

  /** Alertas de las inscripciones vigentes que cumplan `scope`, con los datos de `sources`. */
  async evaluate(scope: Prisma.EnrollmentWhereInput, sources: AlertSources) {
    const rules = await this.getRules();
    const where: Prisma.EnrollmentWhereInput = {
      ...CURRENT_ENROLLMENT,
      ...scope,
    };
    const facts = new Map<string, StudentFacts>();
    const factsOf = (id: string) => {
      const found = facts.get(id) ?? { grades: [], absentDays: [], faults: [] };
      facts.set(id, found);
      return found;
    };

    const [grades, absences, faults] = await Promise.all([
      sources.grades && (rules.failingSubjects || rules.gradeDrop)
        ? this.prisma.grade.findMany({
            // Inicial se evalúa sin notas numéricas.
            where: {
              enrollment: {
                AND: [where, { classroom: { level: { not: "INICIAL" } } }],
              },
            },
            select: GRADE_SELECT,
          })
        : [],
      sources.attendance && rules.absences
        ? this.absentDays(where, rules.absences)
        : new Map<string, string[]>(),
      sources.conduct && rules.seriousFaults
        ? this.prisma.disciplinaryRecord.findMany({
            where: {
              academicYear: { status: "ACTIVE" },
              faultType: { in: ["GRAVE", "MUY_GRAVE"] },
              sanctionStatus: { not: "CANCELLED" },
              student: { enrollments: { some: where } },
            },
            select: {
              title: true,
              faultType: true,
              student: {
                select: {
                  enrollments: { where, select: { id: true }, take: 1 },
                },
              },
            },
            orderBy: { incidentDate: "desc" },
          })
        : [],
    ]);
    for (const g of grades) {
      factsOf(g.enrollmentId).grades.push({
        ...g,
        subject: g.teacherAssignment.subject.name,
        trimester: g.trimester.order,
      });
    }
    absences.forEach((days, id) => (factsOf(id).absentDays = days));
    for (const f of faults) factsOf(f.student.enrollments[0].id).faults.push(f);

    const found = new Map(
      [...facts]
        .map(
          ([id, f]) =>
            [
              id,
              { reasons: evaluateStudent(f, rules), faults: f.faults },
            ] as const,
        )
        .filter(([, f]) => f.reasons.length > 0),
    );
    const enrollments = await this.prisma.enrollment.findMany({
      where: { id: { in: [...found.keys()] } },
      select: {
        id: true,
        studentId: true,
        student: {
          select: { names: true, lastNamePaterno: true, lastNameMaterno: true },
        },
        classroom: {
          select: {
            id: true,
            level: true,
            grade: true,
            section: true,
            shift: true,
          },
        },
        alertFollowUps: {
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            note: true,
            covered: true,
            createdAt: true,
            createdBy: { select: { fullName: true } },
          },
        },
      },
    });

    const visible: Record<ReasonType, boolean> = {
      FAILING: sources.grades,
      GRADE_DROP: sources.grades,
      ABSENCES: sources.attendance,
      SERIOUS_FAULT: sources.conduct,
    };
    const since = Date.now() - FOLLOW_UP_DAYS * DAY_MS;
    const alerts = enrollments.map((e) => {
      const { reasons, faults: studentFaults } = found.get(e.id)!;
      const { names, lastNamePaterno, lastNameMaterno } = e.student;
      // Una nota puede mencionar la conducta o las notas: se muestra solo a quien ve todo lo que cubre.
      // La del asesor no cubre nada y puede hablar de todo.
      const followUps = e.alertFollowUps.filter((f) => {
        const types = Object.keys(f.covered as Covered) as ReasonType[];
        return (types.length ? types : Object.keys(visible)).every(
          (type) => visible[type as ReasonType],
        );
      });
      return {
        enrollmentId: e.id,
        studentId: e.studentId,
        fullName: [lastNamePaterno, lastNameMaterno, names]
          .filter(Boolean)
          .join(" "),
        classroom: e.classroom,
        level: levelOf(reasons, studentFaults),
        reasons,
        attended: isAttended(
          reasons,
          e.alertFollowUps
            .filter((f) => f.createdAt.getTime() >= since)
            .map((f) => f.covered as Covered),
        ),
        followUps: followUps.map((f) => ({
          id: f.id,
          note: f.note,
          createdAt: f.createdAt,
          author: f.createdBy.fullName,
        })),
      };
    });
    // Primero lo urgente y con más motivos.
    alerts.sort(
      (a, b) =>
        Number(b.level === "URGENT") - Number(a.level === "URGENT") ||
        b.reasons.length - a.reasons.length ||
        a.fullName.localeCompare(b.fullName, "es"),
    );
    return { rules, sources, alerts };
  }

  async addFollowUp(
    enrollmentId: string,
    note: string,
    user: AuthenticatedUser,
  ) {
    if (
      !(await this.prisma.enrollment.count({
        where: { id: enrollmentId, ...CURRENT_ENROLLMENT },
      }))
    ) {
      throw new NotFoundException(
        "El estudiante no está inscrito en la gestión vigente.",
      );
    }
    const [alert] = (await this.list(user, enrollmentId)).alerts;
    if (!alert)
      throw new ConflictException(
        "Esta alerta ya no está activa. Actualiza la lista.",
      );
    const covered: Covered = Object.fromEntries(
      alert.reasons.map((r) => [r.type, r.count]),
    );
    const { id } = await this.prisma.alertFollowUp.create({
      data: { enrollmentId, note, covered, createdById: user.userId },
      select: { id: true },
    });
    return { id };
  }

  /** Días de falta completa sin justificar, por inscripción. */
  private async absentDays(
    where: Prisma.EnrollmentWhereInput,
    min: number,
  ): Promise<Map<string, string[]>> {
    const until = new Date(`${todayInBolivia()}T00:00:00.000Z`);
    const date = {
      gt: new Date(until.getTime() - ABSENCE_WINDOW_DAYS * DAY_MS),
      lte: until,
    };
    // Primero quién tiene suficientes días con alguna falta; luego el día completo solo de ellos.
    const withAbsence = await this.prisma.attendanceRecord.groupBy({
      by: ["enrollmentId", "date"],
      where: { date, status: "ABSENT", enrollment: where },
    });
    const days = new Map<string, number>();
    for (const r of withAbsence)
      days.set(r.enrollmentId, (days.get(r.enrollmentId) ?? 0) + 1);
    const ids = [...days].filter(([, n]) => n >= min).map(([id]) => id);
    if (!ids.length) return new Map();

    const byStudent = await this.attendanceDays({ id: { in: ids } }, date.gt);
    return new Map(
      [...byStudent].map(([id, all]) => [
        id,
        all.filter((d) => d.status === "ABSENT").map((d) => d.day),
      ]),
    );
  }

  /**
   * Estado de cada día con registro después de `after`, por inscripción y en orden (regla única
   * `classifyDay`).
   *
   * Si nadie tomó asistencia en un curso, el cierre automático marca falta a todos: esa falta no
   * dice nada del estudiante y no se cuenta.
   */
  async attendanceDays(
    enrollment: Prisma.EnrollmentWhereInput,
    after: Date,
  ): Promise<Map<string, { day: string; status: DayStatus }[]>> {
    const date = {
      gt: after,
      lte: new Date(`${todayInBolivia()}T00:00:00.000Z`),
    };
    const records = await this.prisma.attendanceRecord.findMany({
      where: { date, enrollment },
      select: {
        enrollmentId: true,
        date: true,
        status: true,
        classPeriod: { select: { order: true } },
        enrollment: { select: { classroomId: true } },
      },
      orderBy: { date: "asc" },
    });
    if (!records.length) return new Map();
    const classrooms = [
      ...new Set(records.map((r) => r.enrollment.classroomId)),
    ];
    const taken = await this.prisma.$queryRaw<
      { classroomId: string; date: Date }[]
    >`
      SELECT DISTINCT e."classroomId", r."date"
      FROM "attendance_records" r JOIN "Enrollment" e ON e."id" = r."enrollment_id"
      WHERE e."classroomId" = ANY(${classrooms})
        AND r."date" > ${date.gt} AND r."date" <= ${date.lte}
        AND r."method" <> 'SYSTEM_AUTO' AND r."status" <> 'EXCUSED'`;
    const takenDays = new Set(
      taken.map((t) => `${t.classroomId}|${t.date.toISOString().slice(0, 10)}`),
    );

    const byStudent = new Map<
      string,
      { classroomId: string; days: Map<string, DayRecords> }
    >();
    for (const r of records) {
      const day = r.date.toISOString().slice(0, 10);
      const own = byStudent.get(r.enrollmentId) ?? {
        classroomId: r.enrollment.classroomId,
        days: new Map<string, DayRecords>(),
      };
      own.days.set(day, [
        ...(own.days.get(day) ?? []),
        { status: r.status, order: r.classPeriod.order },
      ]);
      byStudent.set(r.enrollmentId, own);
    }
    return new Map(
      [...byStudent].map(([id, { classroomId, days }]) => [
        id,
        [...days]
          .map(([day, d]) => ({ day, status: classifyDay(d)! }))
          .filter(
            (d) =>
              d.status !== "ABSENT" || takenDays.has(`${classroomId}|${d.day}`),
          ),
      ]),
    );
  }
}
