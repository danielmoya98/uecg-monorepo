import { Injectable, NotFoundException } from "@nestjs/common";
import { tallyDays } from "../attendance/day-status";
import { CURRENT_ENROLLMENT } from "../common/account-standing";
import { failingSubjects, scoresBySubject } from "../early-alerts/alert-rules";
import {
  EarlyAlertsService,
  GRADE_SELECT,
} from "../early-alerts/early-alerts.service";
import { PrismaService } from "../prisma/prisma.service";

const ALL_SOURCES = { grades: true, attendance: true, conduct: true };
const CLASSROOM = {
  id: true,
  level: true,
  grade: true,
  section: true,
  shift: true,
} as const;
const NAME = {
  names: true,
  lastNamePaterno: true,
  lastNameMaterno: true,
} as const;
const fullName = (s: {
  names: string;
  lastNamePaterno: string | null;
  lastNameMaterno: string | null;
}) => [s.lastNamePaterno, s.lastNameMaterno, s.names].filter(Boolean).join(" ");
const dayBefore = (d: Date) => new Date(d.getTime() - 86_400_000);

/**
 * Vista del asesor de curso: su curso completo (todas las materias, asistencia y conducta), solo
 * para consulta. No cambia notas ni asistencia de otros docentes.
 */
@Injectable()
export class CourseAdvisorService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly alerts: EarlyAlertsService,
  ) {}

  async classrooms(userId: string) {
    const rows = await this.prisma.classroom.findMany({
      where: { advisorId: userId, academicYear: { status: "ACTIVE" } },
      select: {
        ...CLASSROOM,
        _count: { select: { enrollments: { where: CURRENT_ENROLLMENT } } },
      },
      orderBy: [{ level: "asc" }, { grade: "asc" }, { section: "asc" }],
    });
    return rows.map(({ _count, ...c }) => ({
      ...c,
      students: _count.enrollments,
    }));
  }

  async students(userId: string, classroomId: string) {
    const classroom = await this.prisma.classroom.findFirst({
      where: {
        id: classroomId,
        advisorId: userId,
        academicYear: { status: "ACTIVE" },
      },
      select: { ...CLASSROOM, academicYear: { select: { startDate: true } } },
    });
    if (!classroom)
      throw new NotFoundException(
        "No eres asesor de este curso en la gestión activa.",
      );
    const { academicYear, ...course } = classroom;
    const graded = course.level !== "INICIAL";
    const where = { ...CURRENT_ENROLLMENT, classroomId };

    const [enrollments, grades, days, { alerts }] = await Promise.all([
      this.prisma.enrollment.findMany({
        where,
        select: {
          id: true,
          studentId: true,
          student: {
            select: {
              ...NAME,
              _count: {
                select: {
                  disciplinaryRecords: {
                    where: {
                      academicYear: { status: "ACTIVE" },
                      sanctionStatus: { not: "CANCELLED" },
                    },
                  },
                },
              },
            },
          },
        },
      }),
      graded
        ? this.prisma.grade.findMany({
            where: { enrollment: where },
            select: GRADE_SELECT,
          })
        : [],
      this.alerts.attendanceDays(where, dayBefore(academicYear.startDate)),
      this.alerts.evaluate({ classroomId }, ALL_SOURCES),
    ]);

    const rowsOf = new Map<string, Parameters<typeof scoresBySubject>[0]>();
    for (const g of grades) {
      const row = {
        ...g,
        subject: g.teacherAssignment.subject.name,
        trimester: g.trimester.order,
      };
      rowsOf.set(g.enrollmentId, [...(rowsOf.get(g.enrollmentId) ?? []), row]);
    }
    const scores = new Map(
      [...rowsOf].map(([id, rows]) => [id, scoresBySubject(rows)]),
    );
    // El mismo trimestre para todos: el último con notas de al menos la mitad del curso (recién
    // empezado un trimestre, casi nadie tendría promedio).
    const withScores = (t: number) =>
      [...scores.values()].filter((own) =>
        [...own.values()].some((byTrimester) => byTrimester.has(t)),
      ).length;
    const trimester =
      [3, 2, 1].find((t) => withScores(t) * 2 >= enrollments.length) ??
      [3, 2, 1].find((t) => withScores(t) > 0) ??
      0;
    const alertOf = new Map(alerts.map((a) => [a.enrollmentId, a]));

    const students = enrollments.map((e) => {
      const own = scores.get(e.id) ?? new Map<string, Map<number, number>>();
      const last = [...own.values()]
        .map((t) => t.get(trimester))
        .filter((s) => s !== undefined);
      const tally = tallyDays((days.get(e.id) ?? []).map((d) => d.status));
      const alert = alertOf.get(e.id);
      return {
        enrollmentId: e.id,
        studentId: e.studentId,
        fullName: fullName(e.student),
        average: last.length
          ? Math.round(last.reduce((a, b) => a + b, 0) / last.length)
          : null,
        failing: failingSubjects(own).length,
        absences: tally.ABSENT,
        lates: tally.LATE,
        faults: e.student._count.disciplinaryRecords,
        alert: alert
          ? {
              level: alert.level,
              attended: alert.attended,
              reasons: alert.reasons.map((r) => r.text),
            }
          : null,
      };
    });
    students.sort((a, b) => a.fullName.localeCompare(b.fullName, "es"));
    return {
      classroom: course,
      graded,
      trimester: trimester || null,
      students,
    };
  }

  async student(userId: string, enrollmentId: string) {
    const enrollment = await this.prisma.enrollment.findFirst({
      where: {
        id: enrollmentId,
        ...CURRENT_ENROLLMENT,
        classroom: { advisorId: userId },
      },
      select: {
        id: true,
        studentId: true,
        academicYearId: true,
        student: { select: NAME },
        classroom: { select: CLASSROOM },
        academicYear: { select: { startDate: true } },
        alertFollowUps: {
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            note: true,
            createdAt: true,
            createdBy: { select: { fullName: true } },
          },
        },
      },
    });
    if (!enrollment)
      throw new NotFoundException(
        "El estudiante no es de un curso que asesoras.",
      );
    const graded = enrollment.classroom.level !== "INICIAL";

    const [grades, days, conduct, { alerts }] = await Promise.all([
      this.prisma.grade.findMany({
        where: { enrollmentId },
        select: {
          ...GRADE_SELECT,
          teacherAssignment: {
            select: {
              subject: { select: { name: true } },
              teacher: { select: { fullName: true } },
            },
          },
        },
      }),
      this.alerts.attendanceDays(
        { id: enrollmentId },
        dayBefore(enrollment.academicYear.startDate),
      ),
      this.prisma.disciplinaryRecord.findMany({
        where: {
          studentId: enrollment.studentId,
          academicYearId: enrollment.academicYearId,
          sanctionStatus: { not: "CANCELLED" },
        },
        select: {
          id: true,
          title: true,
          description: true,
          faultType: true,
          incidentDate: true,
          sanction: true,
        },
        orderBy: { incidentDate: "desc" },
      }),
      this.alerts.evaluate({ id: enrollmentId }, ALL_SOURCES),
    ]);

    const bySubject = scoresBySubject(
      grades.map((g) => ({
        ...g,
        subject: g.teacherAssignment.subject.name,
        trimester: g.trimester.order,
      })),
    );
    const teacherOf = new Map(
      grades.map((g) => [
        g.teacherAssignment.subject.name,
        g.teacherAssignment.teacher.fullName,
      ]),
    );
    const all = days.get(enrollmentId) ?? [];
    return {
      enrollmentId,
      studentId: enrollment.studentId,
      fullName: fullName(enrollment.student),
      classroom: enrollment.classroom,
      graded,
      // Inicial se evalúa sin notas numéricas.
      subjects: [...(graded ? teacherOf : [])]
        .map(([subject, teacher]) => ({
          subject,
          teacher,
          scores: [1, 2, 3].map((t) => bySubject.get(subject)?.get(t) ?? null),
        }))
        .sort((a, b) => a.subject.localeCompare(b.subject, "es")),
      attendance: {
        totals: tallyDays(all.map((d) => d.status)),
        /** Solo los días con novedad, del más reciente al más antiguo. */
        days: all.filter((d) => d.status !== "PRESENT").reverse(),
      },
      conduct,
      alert: alerts[0]
        ? {
            level: alerts[0].level,
            attended: alerts[0].attended,
            reasons: alerts[0].reasons,
          }
        : null,
      notes: enrollment.alertFollowUps.map(({ createdBy, ...n }) => ({
        ...n,
        author: createdBy.fullName,
      })),
    };
  }

  /** No da la alerta por atendida (`covered` vacío): eso lo decide Dirección. */
  async addNote(userId: string, enrollmentId: string, note: string) {
    const own = await this.prisma.enrollment.count({
      where: {
        id: enrollmentId,
        ...CURRENT_ENROLLMENT,
        classroom: { advisorId: userId },
      },
    });
    if (!own)
      throw new NotFoundException(
        "El estudiante no es de un curso que asesoras.",
      );
    return this.prisma.alertFollowUp.create({
      data: { enrollmentId, note, covered: {}, createdById: userId },
      select: { id: true },
    });
  }
}
