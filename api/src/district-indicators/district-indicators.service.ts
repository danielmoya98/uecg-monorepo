import { Injectable, NotFoundException } from "@nestjs/common";
import type {
  EnrollmentStatus,
  PromotionStatus,
} from "../../prisma/generated/client";
import { PrismaService } from "../prisma/prisma.service";

export interface IndicatorCounts {
  /** Inscritos en algún momento del año: los que siguen y los que se fueron. */
  enrolled: number;
  transferred: number;
  /** Retirados por otro motivo que no es abandono. */
  withdrawn: number;
  dropped: number;
  /** Matrícula de hoy (o del cierre, si la gestión terminó). */
  current: number;
  approved: number;
  failed: number;
  /** Siguen inscritos y todavía no tienen dictamen. */
  pending: number;
}

interface Row {
  status: EnrollmentStatus;
  statusReason: string | null;
  promotionStatus: PromotionStatus;
}

const empty = (): IndicatorCounts => ({
  enrolled: 0,
  transferred: 0,
  withdrawn: 0,
  dropped: 0,
  current: 0,
  approved: 0,
  failed: 0,
  pending: 0,
});

/** El motivo se elige al dar de baja: «ABANDONO O DESERCIÓN ESCOLAR». */
const isDropout = (reason: string | null) =>
  /abandono|deserci/i.test(reason ?? "");

/** Suma una inscripción. En trámite y rechazadas no son matrícula. */
export function countEnrollment(counts: IndicatorCounts, e: Row) {
  if (e.status === "TRASLADO") counts.transferred++;
  else if (e.status === "RETIRADO")
    counts[isDropout(e.statusReason) ? "dropped" : "withdrawn"]++;
  else if (e.status === "INSCRITO" || e.status === "OBSERVADO") {
    counts.current++;
    if (e.promotionStatus === "PROMOVIDO" || e.promotionStatus === "EGRESADO")
      counts.approved++;
    else if (e.promotionStatus === "RETENIDO") counts.failed++;
    else counts.pending++;
  } else return;
  counts.enrolled++;
}

/** Matrícula, abandono y aprobación por grado y sexo. Solo cantidades: ningún dato de estudiantes. */
@Injectable()
export class DistrictIndicatorsService {
  constructor(private readonly prisma: PrismaService) {}

  async get(academicYearId?: string) {
    const year = await this.prisma.academicYear.findFirst({
      where: academicYearId ? { id: academicYearId } : { status: "ACTIVE" },
      select: { id: true, year: true, status: true, directorName: true },
    });
    if (!year) throw new NotFoundException("No se encontró la gestión");

    const [classrooms, enrollments, institution] = await Promise.all([
      this.prisma.classroom.findMany({
        where: { academicYearId: year.id },
        select: { id: true, level: true, grade: true },
        orderBy: [{ level: "asc" }, { grade: "asc" }],
      }),
      this.prisma.enrollment.findMany({
        where: { academicYearId: year.id },
        select: {
          classroomId: true,
          status: true,
          statusReason: true,
          promotionStatus: true,
          student: { select: { gender: true } },
        },
      }),
      this.prisma.institution.findFirst({
        select: {
          name: true,
          rueCode: true,
          district: true,
          director: { select: { fullName: true } },
        },
      }),
    ]);

    const rows = new Map<
      string,
      Pick<(typeof classrooms)[number], "level" | "grade"> & {
        courses: number;
        male: IndicatorCounts;
        female: IndicatorCounts;
      }
    >();
    const byClassroom = new Map<string, string>();
    for (const { id, level, grade } of classrooms) {
      const key = `${level}-${grade}`;
      const row = rows.get(key) ?? {
        level,
        grade,
        courses: 0,
        male: empty(),
        female: empty(),
      };
      row.courses++;
      rows.set(key, row);
      byClassroom.set(id, key);
    }
    for (const e of enrollments) {
      const row = rows.get(byClassroom.get(e.classroomId) ?? "");
      if (row)
        countEnrollment(
          e.student.gender === "FEMENINO" ? row.female : row.male,
          e,
        );
    }

    return {
      year: year.year,
      closed: year.status === "CLOSED",
      institution: institution && {
        name: institution.name,
        rueCode: institution.rueCode,
        district: institution.district,
      },
      // Una gestión cerrada conserva al Director de entonces.
      director: year.directorName ?? institution?.director?.fullName ?? null,
      inReview: enrollments.filter((e) => e.status === "REVISION_SIE").length,
      grades: [...rows.values()],
    };
  }
}
