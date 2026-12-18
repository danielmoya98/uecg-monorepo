import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import React from 'react';
import { renderToBuffer } from '@react-pdf/renderer';
import { PrismaService } from '../prisma/prisma.service';
import { InstitutionConfigService } from '../institutions/institution-config.service';
import { SystemPermissions } from '../auth/constants/permissions.constant';
import type { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { GradeSheetExportDto } from './dto/grade-sheet.dto';
import { directorNameFor } from '../academic-years/director-snapshot';
import {
  GradeSheetPdf,
  type GradeSheetData,
  type SheetAnnualCell,
  type SheetStudentRow,
  type SheetTrimesterCell,
} from './templates/GradeSheetPdf';

const SHIFT_LABEL: Record<string, string> = {
  MANANA: 'Mañana',
  TARDE: 'Tarde',
  NOCHE: 'Noche',
};

const cap = (s: string) =>
  s ? s.charAt(0).toUpperCase() + s.slice(1).toLowerCase() : s;

const average = (values: Array<number | null | undefined>): number | null => {
  const v = values.filter((x): x is number => typeof x === 'number');
  return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null;
};

/** PRIMER_TRIMESTRE → "Primer trimestre" */
const trimesterLabel = (name: string) => cap(name.replace(/_/g, ' '));

@Injectable()
export class GradeSheetService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly institutionConfig: InstitutionConfigService,
  ) {}

  async generate(
    user: AuthenticatedUser,
    dto: GradeSheetExportDto,
  ): Promise<{ buffer: Buffer; fileName: string; summary: string }> {
    const perms = user.permissions ?? [];
    const canAll =
      perms.includes(SystemPermissions.READ_ALL_GRADE) ||
      perms.includes(SystemPermissions.MANAGE_ALL);

    if (dto.type === 'TRIMESTER' && !dto.trimesterId) {
      throw new BadRequestException('Indica el trimestre de la sábana.');
    }

    const classroom = await this.prisma.classroom.findUnique({
      where: { id: dto.classroomId },
      include: {
        academicYear: true,
        advisor: { select: { fullName: true } },
        subjectAssignments: {
          // Alcance: el docente solo ve las materias que dicta en este curso
          where: canAll ? undefined : { teacherId: user.userId },
          include: {
            subject: true,
            teacher: { select: { fullName: true } },
          },
          orderBy: { subject: { name: 'asc' } },
        },
        enrollments: {
          where: { status: 'INSCRITO' },
          include: { student: true },
          orderBy: [
            { student: { lastNamePaterno: 'asc' } },
            { student: { lastNameMaterno: 'asc' } },
            { student: { names: 'asc' } },
          ],
        },
      },
    });

    if (!classroom) throw new NotFoundException('Curso no encontrado.');
    if (classroom.subjectAssignments.length === 0) {
      // Para quien ve todo es un dato faltante (400), no un permiso negado (403).
      if (canAll) throw new BadRequestException('El curso no tiene materias asignadas.');
      throw new ForbiddenException('No dictas materias en este curso.');
    }

    const [institution, emitter] = await Promise.all([
      this.institutionConfig.getOrNull(),
      this.prisma.user.findUnique({
        where: { id: user.userId },
        select: { fullName: true },
      }),
    ]);

    const assignments = classroom.subjectAssignments;
    const assignmentIds = assignments.map((a) => a.id);
    const enrollmentIds = classroom.enrollments.map((e) => e.id);
    const isPartial = !canAll;
    const partialTeacherName = isPartial
      ? (emitter?.fullName ?? assignments[0]?.teacher?.fullName)
      : undefined;

    const subjects = assignments.map((a) => ({
      id: a.id,
      name: a.subject.name,
      teacherName: a.teacher?.fullName ?? '',
    }));

    const base = {
      isPartial,
      partialTeacherName,
      institution: {
        name: institution?.name ?? 'Unidad Educativa',
        rueCode: institution?.rueCode,
        district: institution?.district,
        municipality: institution?.municipality,
        // Gestión cerrada: firma quien la cerró, aunque hoy el titular sea otro.
        directorName: directorNameFor(classroom.academicYear, (institution as any)?.director?.fullName),
      },
      classroom: {
        title: `${cap(classroom.grade)} "${classroom.section}"`,
        level: cap(classroom.level),
        shift: SHIFT_LABEL[classroom.shift] ?? cap(classroom.shift),
        advisorName: classroom.advisor?.fullName ?? null,
      },
      subjects,
      yearLabel: String(classroom.academicYear.year),
      emittedBy: emitter?.fullName ?? 'Usuario del sistema',
      emittedAt: new Intl.DateTimeFormat('es-BO', {
        timeZone: 'America/La_Paz',
        dateStyle: 'short',
        timeStyle: 'short',
      }).format(new Date()),
      logoPath: this.resolveLogo(),
    };

    const studentName = (s: any) =>
      `${s.lastNamePaterno ?? ''} ${s.lastNameMaterno ?? ''} ${s.names}`
        .replace(/\s+/g, ' ')
        .trim();

    let element: React.ReactElement;
    let periodLabel: string;

    if (dto.type === 'TRIMESTER') {
      const trimester = await this.prisma.trimester.findUnique({
        where: { id: dto.trimesterId },
      });
      if (!trimester || trimester.academicYearId !== classroom.academicYearId) {
        throw new BadRequestException(
          'El trimestre no pertenece a la gestión del curso.',
        );
      }
      periodLabel = trimester.name.replace(/_/g, ' ');

      const grades = await this.prisma.grade.findMany({
        where: {
          trimesterId: trimester.id,
          teacherAssignmentId: { in: assignmentIds },
          enrollmentId: { in: enrollmentIds },
        },
      });
      const map = new Map(
        grades.map((g) => [`${g.enrollmentId}_${g.teacherAssignmentId}`, g]),
      );

      const students: SheetStudentRow<SheetTrimesterCell>[] =
        classroom.enrollments.map((en) => {
          const cells: Record<string, SheetTrimesterCell> = {};
          for (const a of assignments) {
            const g = map.get(`${en.id}_${a.id}`);
            cells[a.id] = {
              ser: g?.scoreSer ?? null,
              saber: g?.scoreSaber ?? null,
              hacer: g?.scoreHacer ?? null,
              auto: g?.scoreAuto ?? null,
              total: g ? (g.finalScore ?? g.totalScore ?? null) : null,
            };
          }
          return {
            fullName: studentName(en.student),
            rude: en.student.rudeCode,
            cells,
            generalAverage: average(Object.values(cells).map((c) => c.total)),
          };
        });

      const data: GradeSheetData<SheetTrimesterCell> = {
        ...base,
        kind: 'TRIMESTER',
        periodLabel,
        isDraft: trimester.isOpen,
        draftReason: trimester.isOpen ? 'Trimestre en curso' : undefined,
        students,
      };
      element = React.createElement(GradeSheetPdf, { data });
    } else {
      periodLabel = 'RESUMEN ANUAL';
      const trimesters = await this.prisma.trimester.findMany({
        where: { academicYearId: classroom.academicYearId },
        orderBy: { order: 'asc' },
      });
      const tIndex = new Map(trimesters.map((t) => [t.id, t.order]));

      const [grades, summaries] = await Promise.all([
        this.prisma.grade.findMany({
          where: {
            teacherAssignmentId: { in: assignmentIds },
            enrollmentId: { in: enrollmentIds },
          },
        }),
        this.prisma.annualSubjectSummary.findMany({
          where: { enrollmentId: { in: enrollmentIds } },
        }),
      ]);

      const gradeMap = new Map<string, number | null>();
      for (const g of grades) {
        const order = tIndex.get(g.trimesterId);
        if (!order) continue;
        gradeMap.set(
          `${g.enrollmentId}_${g.teacherAssignmentId}_${order}`,
          g.finalScore ?? g.totalScore ?? null,
        );
      }
      // El resumen anual solo tiene sentido con los 3 trimestres calificados:
      // si alguno no tiene ni una nota, se rechaza en vez de imprimir columnas vacías.
      const withGrades = new Set(
        grades
          .filter((g) => (g.finalScore ?? g.totalScore) !== null)
          .map((g) => g.trimesterId),
      );
      const missing = trimesters.filter((t) => !withGrades.has(t.id));
      if (trimesters.length === 0 || missing.length > 0) {
        const names = missing.map((t) => trimesterLabel(t.name)).join(', ');
        throw new BadRequestException(
          trimesters.length === 0
            ? 'La gestión no tiene trimestres configurados.'
            : `El resumen anual necesita notas de los 3 trimestres. Sin notas registradas: ${names}.`,
        );
      }

      const summaryMap = new Map(
        summaries.map((s) => [`${s.enrollmentId}_${s.subjectId}`, s]),
      );

      const students: SheetStudentRow<SheetAnnualCell>[] =
        classroom.enrollments.map((en) => {
          const cells: Record<string, SheetAnnualCell> = {};
          for (const a of assignments) {
            const t = (n: number) =>
              gradeMap.get(`${en.id}_${a.id}_${n}`) ?? null;
            const t1 = t(1);
            const t2 = t(2);
            const t3 = t(3);
            const sum = summaryMap.get(`${en.id}_${a.subjectId}`);
            cells[a.id] = {
              t1,
              t2,
              t3,
              average:
                sum?.finalAnnualScore ??
                sum?.annualAverage ??
                average([t1, t2, t3]),
            };
          }
          const avgs = Object.values(cells).map((c) => c.average);
          let result: SheetStudentRow<SheetAnnualCell>['result'] = null;
          if (!isPartial) {
            if (avgs.some((v) => v === null)) result = 'INCOMPLETO';
            else if (avgs.some((v) => (v as number) < 51)) result = 'OBSERVADO';
            else result = 'APROBADO';
          }
          return {
            fullName: studentName(en.student),
            rude: en.student.rudeCode,
            cells,
            generalAverage: average(avgs),
            result,
          };
        });

      const closed = classroom.academicYear.status === 'CLOSED';
      const data: GradeSheetData<SheetAnnualCell> = {
        ...base,
        kind: 'ANNUAL',
        periodLabel,
        isDraft: !closed,
        draftReason: closed ? undefined : 'Gestión en curso',
        students,
      };
      element = React.createElement(GradeSheetPdf, { data });
    }

    const buffer = await renderToBuffer(element as any);
    const safe = `${base.classroom.title}_${periodLabel}`
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^a-zA-Z0-9]+/g, '_');
    return {
      buffer,
      fileName: `Sabana_${safe}_${base.yearLabel}.pdf`,
      summary: `${base.classroom.title} ${base.classroom.level} · ${periodLabel}`,
    };
  }

  private resolveLogo(): string | null {
    const p = path.join(process.cwd(), 'assets', 'logo.png');
    return fs.existsSync(p) ? p : null;
  }
}
