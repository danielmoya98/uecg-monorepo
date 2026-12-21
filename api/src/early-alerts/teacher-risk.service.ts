import { Injectable } from "@nestjs/common";
import { todayInBolivia } from "../calendar-seasons/calendar-seasons.service";
import { CURRENT_ENROLLMENT } from "../common/account-standing";
import { PrismaService } from "../prisma/prisma.service";
import {
  ABSENCE_WINDOW_DAYS,
  evaluateSubject,
  levelOf,
  scoresBySubject,
} from "./alert-rules";
import { EarlyAlertsService, GRADE_SELECT } from "./early-alerts.service";

const DAY_MS = 86_400_000;
const keyOf = (enrollmentId: string, assignmentId: string) =>
  `${enrollmentId}|${assignmentId}`;

/**
 * Estudiantes en riesgo para un docente: solo con lo de sus propias materias (sus notas y las
 * faltas que se pasaron en sus clases). Las otras materias y la conducta las ven el asesor y
 * Dirección.
 */
@Injectable()
export class TeacherRiskService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly alerts: EarlyAlertsService,
  ) {}

  async list(userId: string) {
    const today = new Date(`${todayInBolivia()}T00:00:00.000Z`);
    const [rules, assignments] = await Promise.all([
      this.alerts.getRules(),
      this.prisma.teacherAssignment.findMany({
        where: {
          classroom: { academicYear: { status: "ACTIVE" } },
          // También las que cubre hoy como suplente, igual que en la planilla de notas.
          OR: [
            { teacherId: userId },
            {
              substitutions: {
                some: {
                  substituteTeacherId: userId,
                  status: "ACTIVE",
                  startDate: { lte: today },
                  endDate: { gte: today },
                },
              },
            },
          ],
        },
        select: {
          id: true,
          subject: { select: { name: true } },
          classroom: {
            select: {
              id: true,
              level: true,
              grade: true,
              section: true,
              shift: true,
            },
          },
        },
      }),
    ]);
    if (!assignments.length) return { rules, students: [] };

    const mine = { in: assignments.map((a) => a.id) };
    const [enrollments, grades, absences] = await Promise.all([
      this.prisma.enrollment.findMany({
        where: {
          ...CURRENT_ENROLLMENT,
          classroomId: { in: assignments.map((a) => a.classroom.id) },
        },
        select: {
          id: true,
          classroomId: true,
          student: {
            select: {
              names: true,
              lastNamePaterno: true,
              lastNameMaterno: true,
              gender: true,
            },
          },
        },
      }),
      // Inicial se evalúa sin notas numéricas.
      this.prisma.grade.findMany({
        where: {
          teacherAssignmentId: mine,
          enrollment: { classroom: { level: { not: "INICIAL" } } },
        },
        select: { ...GRADE_SELECT, teacherAssignmentId: true },
      }),
      // Una clase de varios periodos seguidos cuenta como una falta por día. La falta automática
      // del cierre del turno no lleva materia, así que aquí solo están las que pasó el docente.
      rules.absences
        ? this.prisma.attendanceRecord.groupBy({
            by: ["enrollmentId", "teacherAssignmentId", "date"],
            where: {
              teacherAssignmentId: mine,
              status: "ABSENT",
              date: {
                gt: new Date(today.getTime() - ABSENCE_WINDOW_DAYS * DAY_MS),
                lte: today,
              },
            },
            orderBy: { date: "asc" },
          })
        : [],
    ]);

    const scores = scoresBySubject(
      grades.map((g) => ({
        ...g,
        subject: keyOf(g.enrollmentId, g.teacherAssignmentId),
        trimester: g.trimester.order,
      })),
    );
    const absentDays = new Map<string, string[]>();
    for (const a of absences) {
      const key = keyOf(a.enrollmentId, a.teacherAssignmentId!);
      absentDays.set(key, [
        ...(absentDays.get(key) ?? []),
        a.date.toISOString().slice(0, 10),
      ]);
    }

    const students = assignments.flatMap((assignment) =>
      enrollments
        .filter((e) => e.classroomId === assignment.classroom.id)
        .flatMap((e) => {
          const key = keyOf(e.id, assignment.id);
          const own = scores.get(key) ?? new Map<number, number>();
          const reasons = evaluateSubject(
            own,
            absentDays.get(key) ?? [],
            rules,
          );
          if (!reasons.length) return [];
          const { names, lastNamePaterno, lastNameMaterno, gender } = e.student;
          return [
            {
              enrollmentId: e.id,
              assignmentId: assignment.id,
              fullName: [lastNamePaterno, lastNameMaterno, names]
                .filter(Boolean)
                .join(" "),
              gender,
              subject: assignment.subject.name,
              classroom: assignment.classroom,
              level: levelOf(reasons, []),
              reasons,
              /** Nota de los trimestres 1, 2 y 3; `null` si aún no tiene. */
              scores: [1, 2, 3].map((t) => own.get(t) ?? null),
            },
          ];
        }),
    );
    // Primero lo urgente; luego la nota más baja.
    const lastScore = (s: (number | null)[]) =>
      s.filter((v) => v !== null).at(-1) ?? 100;
    students.sort(
      (a, b) =>
        Number(b.level === "URGENT") - Number(a.level === "URGENT") ||
        lastScore(a.scores) - lastScore(b.scores) ||
        a.fullName.localeCompare(b.fullName, "es"),
    );
    return { rules, students };
  }
}
