import { Injectable } from "@nestjs/common";
import type {
  EducationLevel,
  SchoolGrade,
} from "../../prisma/generated/client";
import { nextGrade } from "../annual-closure/closure-rollover.service";
import type { AuthenticatedUser } from "../auth/interfaces/authenticated-user.interface";
import { EarlyAlertsService } from "../early-alerts/early-alerts.service";
import { PrismaService } from "../prisma/prisma.service";

/** Lo que la app muestra a pantalla completa, una sola vez. */
export interface KeyMoment {
  /** Identifica el hito: con esta clave se marca como visto. */
  key: string;
  /** Con birrete (pasar de curso o egresar) o sin él. */
  pose: "GRADUATE" | "CHEER";
  kicker: string;
  title: string;
  message: string;
  stats: { label: string; value: string }[];
  /**
   * Boletín que abre «Ver boletín»: el de esa gestión, aunque ya haya empezado otra.
   * `studentId` solo va para el tutor; sin él, es el propio.
   */
  report?: { academicYearId: string; studentId?: string };
}

/** Pasado este plazo ya no es noticia: no se celebra algo viejo al instalar la app. */
const FRESH_DAYS = 30;
const PASSING = 51;
/** Puntos que tiene que subir el promedio para celebrarlo. */
const MIN_RISE = 3;
const GOOD_ATTENDANCE = 85;
const GOOD_STREAK = 10;
const MAX_STATS = 4;

const GRADE: Record<SchoolGrade, string> = {
  PRIMERO: "1.º",
  SEGUNDO: "2.º",
  TERCERO: "3.º",
  CUARTO: "4.º",
  QUINTO: "5.º",
  SEXTO: "6.º",
};
const LEVEL: Record<EducationLevel, string> = {
  INICIAL: "Inicial",
  PRIMARIA: "Primaria",
  SECUNDARIA: "Secundaria",
};
const TRIMESTER = ["", "1.er", "2.º", "3.er"];
/** Notas que la familia ya puede ver. */
const VISIBLE_GRADE = {
  status: { in: ["PUBLISHED", "LOCKED"] as ("PUBLISHED" | "LOCKED")[] },
};

const firstName = (names: string) => {
  const first = names.trim().split(/\s+/)[0] ?? "";
  return first.charAt(0).toUpperCase() + first.slice(1).toLowerCase();
};
const average = (n: number[]) =>
  n.length ? Math.round(n.reduce((a, b) => a + b, 0) / n.length) : null;
const plural = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;

/**
 * Los momentos se calculan del estado actual, no se guardan: si un dictamen se corrige, la
 * celebración equivocada nunca llega a mostrarse. Solo se guarda cuáles ya vio cada persona.
 */
@Injectable()
export class KeyMomentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly earlyAlerts: EarlyAlertsService,
  ) {}

  async pending(user: AuthenticatedUser): Promise<KeyMoment[]> {
    const since = new Date(Date.now() - FRESH_DAYS * 86_400_000);
    const seen = new Set(
      (
        await this.prisma.keyMomentSeen.findMany({
          where: { userId: user.userId },
          select: { key: true },
        })
      ).map((s) => s.key),
    );
    switch (user.role) {
      case "ESTUDIANTE":
        return this.studentMoments(
          { user: { id: user.userId } },
          since,
          seen,
          "own",
        );
      case "PADRE":
        return this.studentMoments(
          { guardians: { some: { guardian: { user: { id: user.userId } } } } },
          since,
          seen,
          "guardian",
        );
      case "DOCENTE":
        return this.teacherMoments(user.userId, since, seen);
      case "DIRECTOR":
        return this.directorMoments(since, seen);
      default:
        return [];
    }
  }

  async markSeen(userId: string, key: string) {
    await this.prisma.keyMomentSeen.upsert({
      where: { userId_key: { userId, key } },
      create: { userId, key },
      update: {},
    });
    return { seen: true };
  }

  // ── Estudiante y tutor ───────────────────────────────

  private async studentMoments(
    student: object,
    since: Date,
    seen: Set<string>,
    viewer: "own" | "guardian",
  ): Promise<KeyMoment[]> {
    // El retenido nunca recibe una celebración: su resultado llega por la notificación normal.
    const promoted = await this.prisma.enrollment.findMany({
      where: {
        student,
        promotionStatus: { in: ["PROMOVIDO", "EGRESADO"] },
        promotionDate: { gt: since },
      },
      orderBy: { promotionDate: "asc" },
      select: {
        id: true,
        promotionStatus: true,
        academicYearId: true,
        academicYear: { select: { year: true, startDate: true } },
        classroom: { select: { level: true, grade: true } },
        student: { select: { id: true, names: true, gender: true } },
        annualSubjectSummaries: {
          select: {
            finalAnnualScore: true,
            t1FinalScore: true,
            t2FinalScore: true,
            t3FinalScore: true,
            subject: { select: { name: true } },
          },
        },
      },
    });

    const moments: KeyMoment[] = [];
    for (const e of promoted) {
      const key = `promotion:${e.id}:${e.promotionStatus}`;
      if (seen.has(key)) continue;
      const name = firstName(e.student.names);
      const o = e.student.gender === "FEMENINO" ? "a" : "o";
      const graduated = e.promotionStatus === "EGRESADO";
      const next = nextGrade(e.classroom.level, e.classroom.grade);
      const nextLabel = next
        ? `${GRADE[next.grade]} de ${LEVEL[next.level]}`
        : null;
      const own = viewer === "own";
      moments.push({
        key,
        pose: "GRADUATE",
        kicker: `Gestión ${e.academicYear.year}`,
        title: graduated
          ? own
            ? "¡Eres bachiller!"
            : `¡${name} es bachiller!`
          : own
            ? `¡Promovid${o}!`
            : `¡${name} fue promovid${o}!`,
        message: graduated
          ? own
            ? `Felicidades, ${name}. Terminaste el colegio.`
            : "Felicidades a toda la familia. Terminó el colegio."
          : own
            ? `Muy bien, ${name}. Lo lograste.${nextLabel ? ` Pasas a ${nextLabel}.` : ""}`
            : `Felicidades a toda la familia.${nextLabel ? ` Pasa a ${nextLabel}.` : ""}`,
        stats: await this.promotionStats(e),
        report: {
          academicYearId: e.academicYearId,
          ...(own ? {} : { studentId: e.student.id }),
        },
      });
    }

    const promotedIds = new Set(promoted.map((e) => e.id));
    for (const m of await this.progressMoments(student, since, viewer)) {
      // Con el resultado de la gestión, la subida del último trimestre ya no se celebra aparte.
      if (!promotedIds.has(m.enrollmentId) && !seen.has(m.moment.key))
        moments.push(m.moment);
    }
    return moments;
  }

  /** Solo datos que alegran: el que no llega a «bueno» se reemplaza por otro o no sale. */
  private async promotionStats(e: {
    id: string;
    academicYear: { startDate: Date };
    annualSubjectSummaries: {
      finalAnnualScore: number | null;
      t1FinalScore: number | null;
      t2FinalScore: number | null;
      t3FinalScore: number | null;
      subject: { name: string };
    }[];
  }) {
    const stats: KeyMoment["stats"] = [];
    const scored = e.annualSubjectSummaries.filter(
      (s) => s.finalAnnualScore !== null,
    );
    const annual = average(scored.map((s) => s.finalAnnualScore as number));
    if (annual !== null && annual >= PASSING)
      stats.push({ label: "Promedio anual", value: String(annual) });

    const best = scored.reduce<(typeof scored)[number] | null>(
      (top, s) =>
        top &&
        (top.finalAnnualScore as number) >= (s.finalAnnualScore as number)
          ? top
          : s,
      null,
    );
    if (best && (best.finalAnnualScore as number) >= PASSING)
      stats.push({ label: "Mejor materia", value: best.subject.name });

    const days =
      (
        await this.earlyAlerts.attendanceDays(
          { id: e.id },
          new Date(e.academicYear.startDate.getTime() - 86_400_000),
        )
      ).get(e.id) ?? [];
    const came = days.filter(
      (d) => d.status !== "ABSENT" && d.status !== "EXCUSED",
    ).length;
    const counted = days.filter((d) => d.status !== "EXCUSED").length;
    const rate = counted ? Math.round((came / counted) * 100) : 0;
    if (rate >= GOOD_ATTENDANCE)
      stats.push({ label: "Asistencia", value: `${rate} %` });

    let streak = 0;
    let run = 0;
    for (const d of days) {
      run = d.status === "ABSENT" ? 0 : run + 1;
      streak = Math.max(streak, run);
    }
    if (streak >= GOOD_STREAK)
      stats.push({ label: "Seguidos sin faltar", value: `${streak} días` });

    if (stats.length < MAX_STATS && annual !== null && annual >= PASSING) {
      const byTrimester = (
        ["t1FinalScore", "t2FinalScore", "t3FinalScore"] as const
      ).map((t) =>
        average(scored.map((s) => s[t]).filter((n): n is number => n !== null)),
      );
      const top = Math.max(...byTrimester.map((n) => n ?? 0));
      if (top >= PASSING)
        stats.push({
          label: "Mejor trimestre",
          value: `${TRIMESTER[byTrimester.indexOf(top) + 1]} (${top})`,
        });
    }
    return stats;
  }

  /** Subió su promedio respecto al trimestre anterior, comparando solo las materias con ambas notas. */
  private async progressMoments(
    student: object,
    since: Date,
    viewer: "own" | "guardian",
  ) {
    const closed = await this.lastClosedTrimester(since);
    if (!closed || closed.order < 2) return [];
    const enrollments = await this.prisma.enrollment.findMany({
      where: {
        student,
        academicYearId: closed.academicYearId,
        status: "INSCRITO",
      },
      select: {
        id: true,
        student: { select: { names: true } },
        grades: {
          where: {
            ...VISIBLE_GRADE,
            finalScore: { not: null },
            trimester: { order: { in: [closed.order - 1, closed.order] } },
          },
          select: {
            finalScore: true,
            trimester: { select: { order: true } },
            teacherAssignment: {
              select: { subject: { select: { name: true } } },
            },
          },
        },
      },
    });

    return enrollments.flatMap((e) => {
      const bySubject = new Map<string, { before?: number; after?: number }>();
      for (const g of e.grades) {
        const subject = g.teacherAssignment.subject.name;
        const pair = bySubject.get(subject) ?? {};
        pair[g.trimester.order === closed.order ? "after" : "before"] =
          g.finalScore as number;
        bySubject.set(subject, pair);
      }
      const pairs = [...bySubject].flatMap(([subject, p]) =>
        p.before === undefined || p.after === undefined
          ? []
          : [{ subject, before: p.before, after: p.after }],
      );
      const before = average(pairs.map((p) => p.before));
      const after = average(pairs.map((p) => p.after));
      if (
        before === null ||
        after === null ||
        after < PASSING ||
        after - before < MIN_RISE
      )
        return [];

      const top = pairs.reduce((a, b) =>
        b.after - b.before > a.after - a.before ? b : a,
      );
      const name = firstName(e.student.names);
      const rise = plural(after - before, "punto", "puntos");
      const moment: KeyMoment = {
        key: `progress:${e.id}:${closed.order}`,
        pose: "CHEER",
        kicker: `${TRIMESTER[closed.order]} trimestre`,
        title:
          viewer === "own"
            ? "¡Subiste tu promedio!"
            : `¡${name} subió su promedio!`,
        message:
          viewer === "own"
            ? `Muy bien, ${name}. Son ${rise} más que el trimestre anterior.`
            : `Son ${rise} más que el trimestre anterior.`,
        stats: [
          { label: "Antes", value: String(before) },
          { label: "Ahora", value: String(after) },
          {
            label: "Lo que más subió",
            value: `${top.subject} (+${top.after - top.before})`,
          },
        ],
      };
      return [{ enrollmentId: e.id, moment }];
    });
  }

  private lastClosedTrimester(since: Date) {
    return this.prisma.trimester.findFirst({
      // `updatedAt` es el momento del cierre: cerrado, el trimestre ya no se edita.
      where: { isOpen: false, updatedAt: { gt: since }, grades: { some: {} } },
      orderBy: [{ academicYear: { year: "desc" } }, { order: "desc" }],
      select: {
        id: true,
        order: true,
        academicYearId: true,
        academicYear: { select: { year: true } },
      },
    });
  }

  // ── Docente ──────────────────────────────────────────

  /** Publicó todas las notas del trimestre sin necesitar prórroga. */
  private async teacherMoments(
    userId: string,
    since: Date,
    seen: Set<string>,
  ): Promise<KeyMoment[]> {
    const closed = await this.lastClosedTrimester(since);
    if (!closed) return [];
    const key = `grades:${closed.id}`;
    if (seen.has(key)) return [];

    const [extensions, assignments] = await Promise.all([
      this.prisma.gradeSubmissionExtension.count({
        where: { teacherId: userId, trimesterId: closed.id },
      }),
      this.prisma.teacherAssignment.findMany({
        where: {
          teacherId: userId,
          // Inicial se evalúa sin notas numéricas.
          classroom: {
            academicYearId: closed.academicYearId,
            level: { not: "INICIAL" },
          },
        },
        select: {
          classroomId: true,
          classroom: {
            select: {
              enrollments: {
                where: { status: "INSCRITO" },
                select: { id: true },
              },
            },
          },
          grades: {
            where: {
              trimesterId: closed.id,
              finalScore: { not: null },
              ...VISIBLE_GRADE,
            },
            select: { enrollmentId: true },
          },
        },
      }),
    ]);
    const expected = assignments.reduce(
      (n, a) => n + a.classroom.enrollments.length,
      0,
    );
    if (extensions > 0 || expected === 0) return [];
    const complete = assignments.every((a) => {
      const graded = new Set(a.grades.map((g) => g.enrollmentId));
      return a.classroom.enrollments.every((e) => graded.has(e.id));
    });
    if (!complete) return [];

    const students = new Set(
      assignments.flatMap((a) => a.classroom.enrollments.map((e) => e.id)),
    );
    return [
      {
        key,
        pose: "CHEER",
        kicker: `Gestión ${closed.academicYear.year}`,
        title: "¡Notas completas!",
        message: `Publicaste todas las notas del ${TRIMESTER[closed.order]} trimestre a tiempo. Gracias por tu trabajo.`,
        stats: [
          {
            label: "Cursos",
            value: String(new Set(assignments.map((a) => a.classroomId)).size),
          },
          { label: "Estudiantes", value: String(students.size) },
          { label: "Notas publicadas", value: String(expected) },
        ],
      },
    ];
  }

  // ── Dirección ────────────────────────────────────────

  private async directorMoments(
    since: Date,
    seen: Set<string>,
  ): Promise<KeyMoment[]> {
    const year = await this.prisma.academicYear.findFirst({
      where: { status: "CLOSED", updatedAt: { gt: since } },
      orderBy: { year: "desc" },
      select: { id: true, year: true },
    });
    if (!year) return [];
    const key = `year:${year.id}`;
    if (seen.has(key)) return [];

    const [results, classrooms] = await Promise.all([
      this.prisma.enrollment.groupBy({
        by: ["promotionStatus"],
        where: {
          academicYearId: year.id,
          promotionStatus: { in: ["PROMOVIDO", "EGRESADO"] },
        },
        _count: true,
      }),
      this.prisma.classroom.count({ where: { academicYearId: year.id } }),
    ]);
    const count = (status: string) =>
      results.find((r) => r.promotionStatus === status)?._count ?? 0;
    // Una gestión antigua cargada sin dictámenes no tiene nada que celebrar.
    if (count("PROMOVIDO") + count("EGRESADO") === 0) return [];
    return [
      {
        key,
        pose: "GRADUATE",
        kicker: `Gestión ${year.year}`,
        title: "¡Gestión cerrada!",
        message: "Un año más completo. Gracias por guiar al colegio.",
        stats: [
          { label: "Promovidos", value: String(count("PROMOVIDO")) },
          { label: "Bachilleres", value: String(count("EGRESADO")) },
          { label: "Cursos", value: String(classrooms) },
        ].filter((s) => s.value !== "0"),
      },
    ];
  }
}
