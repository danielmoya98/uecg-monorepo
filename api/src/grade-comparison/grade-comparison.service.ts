import { Injectable, NotFoundException } from "@nestjs/common";
import { PASSING_SCORE } from "../annual-closure/annual-closure.service";
import { CURRENT_ENROLLMENT } from "../common/account-standing";
import { PrismaService } from "../prisma/prisma.service";
import { scoreStats, type ScoreStats } from "./score-stats";

/** Periodo: el orden del trimestre («1», «2», «3») o «year», el promedio anual. */
type Period = string;
const YEAR = "year";

/** Notas de cada curso y materia de una gestión, listas para comparar paralelos. */
@Injectable()
export class GradeComparisonService {
  constructor(private readonly prisma: PrismaService) {}

  async compare(academicYearId?: string) {
    const year = await this.prisma.academicYear.findFirst({
      where: academicYearId ? { id: academicYearId } : { status: "ACTIVE" },
      select: {
        id: true,
        year: true,
        trimesters: {
          select: { name: true, order: true },
          orderBy: { order: "asc" },
        },
      },
    });
    if (!year) throw new NotFoundException("No se encontró la gestión");

    const enrolled = {
      academicYearId: year.id,
      status: CURRENT_ENROLLMENT.status,
    };
    // Inicial se evalúa sin notas numéricas.
    const [classrooms, grades] = await Promise.all([
      this.prisma.classroom.findMany({
        where: { academicYearId: year.id, level: { not: "INICIAL" } },
        select: {
          id: true,
          level: true,
          grade: true,
          section: true,
          shift: true,
          _count: { select: { enrollments: { where: enrolled } } },
          subjectAssignments: {
            select: {
              id: true,
              subject: { select: { id: true, name: true } },
              teacher: { select: { fullName: true } },
            },
          },
        },
        orderBy: [{ level: "asc" }, { grade: "asc" }, { section: "asc" }],
      }),
      // Un borrador puede estar a medio llenar: solo cuentan las publicadas.
      this.prisma.grade.findMany({
        where: {
          status: { not: "DRAFT" },
          enrollment: enrolled,
          trimester: { academicYearId: year.id },
          teacherAssignment: { classroom: { level: { not: "INICIAL" } } },
        },
        select: {
          enrollmentId: true,
          teacherAssignmentId: true,
          totalScore: true,
          finalScore: true,
          trimester: { select: { order: true } },
        },
      }),
    ]);

    // materia → estudiante → trimestre → nota
    const byAssignment = new Map<string, Map<string, Map<number, number>>>();
    for (const g of grades) {
      const score = g.finalScore ?? g.totalScore;
      if (score === null) continue;
      const students = byAssignment.get(g.teacherAssignmentId) ?? new Map();
      const scores = students.get(g.enrollmentId) ?? new Map();
      scores.set(g.trimester.order, score);
      students.set(g.enrollmentId, scores);
      byAssignment.set(g.teacherAssignmentId, students);
    }

    const orders = year.trimesters.map((t) => t.order);
    const periods: Period[] = [...orders.map(String), YEAR];

    return {
      year: year.year,
      passingScore: PASSING_SCORE,
      trimesters: year.trimesters,
      courses: classrooms.map(({ _count, subjectAssignments, ...c }) => {
        const failing = new Map<Period, Set<string>>();
        const all = new Map<Period, number[]>();
        const graded = new Map<Period, Set<string>>();

        const subjects = subjectAssignments
          .map((a) => {
            const students =
              byAssignment.get(a.id) ?? new Map<string, Map<number, number>>();
            const stats: Record<Period, ScoreStats | null> = {};
            for (const period of periods) {
              const scores: number[] = [];
              for (const [student, own] of students) {
                const score =
                  period === YEAR
                    ? annualAverage(own, orders)
                    : own.get(Number(period));
                if (score === undefined || score === null) continue;
                scores.push(score);
                add(graded, period, student);
                if (score < PASSING_SCORE) add(failing, period, student);
              }
              stats[period] = scoreStats(scores);
              all.set(period, [...(all.get(period) ?? []), ...scores]);
            }
            return {
              assignmentId: a.id,
              subjectId: a.subject.id,
              subject: a.subject.name,
              teacher: a.teacher.fullName,
              stats,
            };
          })
          .sort((a, b) => a.subject.localeCompare(b.subject));

        return {
          ...c,
          students: _count.enrollments,
          /** Todas las materias juntas; `failing` son estudiantes con alguna reprobada. */
          totals: Object.fromEntries(
            periods.map((p) => {
              const average = scoreStats(all.get(p) ?? [])?.average ?? null;
              return [
                p,
                average === null
                  ? null
                  : {
                      average,
                      graded: graded.get(p)?.size ?? 0,
                      failing: failing.get(p)?.size ?? 0,
                    },
              ];
            }),
          ),
          subjects,
        };
      }),
    };
  }
}

const add = (sets: Map<Period, Set<string>>, key: Period, value: string) =>
  sets.set(key, (sets.get(key) ?? new Set<string>()).add(value));

/** Igual que el cierre de gestión: solo con todos los trimestres, y redondeado. */
function annualAverage(scores: Map<number, number>, orders: number[]) {
  if (!orders.length || orders.some((o) => !scores.has(o))) return null;
  return Math.round(
    orders.reduce((sum, o) => sum + scores.get(o)!, 0) / orders.length,
  );
}
