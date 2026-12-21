import { holidaysBetween } from '../calendar-seasons/holidays';
import { classifyDay } from '../attendance/day-status';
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
import { AttendanceSheetExportDto } from './dto/attendance-sheet.dto';
import { directorNameFor } from '../academic-years/director-snapshot';
import {
  AttendanceSheetPdf,
  type AttendanceSheetClassroom,
  type AttendanceSheetData,
  type AttendanceSheetDay,
  type AttendanceSheetStudent,
} from './templates/AttendanceSheetPdf';

const SHIFT_LABEL: Record<string, string> = {
  MANANA: 'Mañana',
  TARDE: 'Tarde',
  NOCHE: 'Noche',
};
const DOW = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];
const MAX_RANGE_DAYS = 42;

const cap = (s: string) =>
  s ? s.charAt(0).toUpperCase() + s.slice(1).toLowerCase() : s;

const parseDay = (s: string) => new Date(`${s}T00:00:00.000Z`);
const dayKey = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (d: Date, n: number) =>
  new Date(d.getTime() + n * 24 * 60 * 60 * 1000);
const fmt = (d: Date) => {
  const [y, m, day] = dayKey(d).split('-');
  return `${day}/${m}/${y}`;
};

@Injectable()
export class AttendanceSheetService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly institutionConfig: InstitutionConfigService,
  ) {}

  private canAll(user: AuthenticatedUser): boolean {
    const perms = user.permissions ?? [];
    return (
      perms.includes(SystemPermissions.READ_ALL_ATTENDANCE) ||
      perms.includes(SystemPermissions.MANAGE_ALL_ATTENDANCE) ||
      perms.includes(SystemPermissions.MANAGE_ALL)
    );
  }

  /** Gestión pedida o, si no se indica, la activa. */
  private yearScope(academicYearId?: string) {
    return academicYearId ? { academicYearId } : { academicYear: { status: 'ACTIVE' as const } };
  }

  /** Cursos que el usuario puede exportar (gestión elegida o activa). */
  async getOptions(user: AuthenticatedUser, academicYearId?: string) {
    const canAll = this.canAll(user);
    const classrooms = await this.prisma.classroom.findMany({
      where: {
        ...this.yearScope(academicYearId),
        ...(canAll
          ? {}
          : { subjectAssignments: { some: { teacherId: user.userId } } }),
      },
      select: {
        id: true,
        grade: true,
        section: true,
        level: true,
        shift: true,
      },
      orderBy: [{ level: 'asc' }, { grade: 'asc' }, { section: 'asc' }],
    });
    return {
      scope: canAll ? 'ALL' : 'OWN',
      classrooms: classrooms.map((c) => ({
        id: c.id,
        label: `${cap(c.grade)} "${c.section}"`,
        level: cap(c.level),
        shift: SHIFT_LABEL[c.shift] ?? cap(c.shift),
      })),
    };
  }

  private resolveRange(dto: AttendanceSheetExportDto) {
    let start: Date;
    let end: Date;
    let title: string;

    if (dto.range === 'RANGE') {
      if (!dto.from || !dto.to) {
        throw new BadRequestException('Indica las fechas "desde" y "hasta".');
      }
      start = parseDay(dto.from);
      end = parseDay(dto.to);
      title = 'POR RANGO DE FECHAS';
    } else {
      if (!dto.date) throw new BadRequestException('Indica la fecha.');
      const anchor = parseDay(dto.date);
      if (dto.range === 'DAY') {
        start = anchor;
        end = anchor;
        title = 'DIARIA';
      } else if (dto.range === 'WEEK') {
        const dow = anchor.getUTCDay() === 0 ? 7 : anchor.getUTCDay();
        start = addDays(anchor, 1 - dow);
        end = addDays(start, 6);
        title = 'SEMANAL';
      } else {
        start = new Date(
          Date.UTC(anchor.getUTCFullYear(), anchor.getUTCMonth(), 1),
        );
        end = new Date(
          Date.UTC(anchor.getUTCFullYear(), anchor.getUTCMonth() + 1, 0),
        );
        title = 'MENSUAL';
      }
    }

    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      throw new BadRequestException('Fecha inválida.');
    }
    if (end < start) {
      throw new BadRequestException(
        'La fecha final no puede ser anterior a la inicial.',
      );
    }
    if ((end.getTime() - start.getTime()) / 86400000 + 1 > MAX_RANGE_DAYS) {
      throw new BadRequestException(
        `El rango máximo es de ${MAX_RANGE_DAYS} días. Para un período más largo exporta por mes.`,
      );
    }
    return { start, end, title };
  }

  async generate(
    user: AuthenticatedUser,
    dto: AttendanceSheetExportDto,
  ): Promise<{ buffer: Buffer; fileName: string; summary: string }> {
    const canAll = this.canAll(user);
    const { start, end, title } = this.resolveRange(dto);

    // Alcance de cursos
    const requested = dto.classroomIds?.length ? dto.classroomIds : null;
    const classrooms = await this.prisma.classroom.findMany({
      where: {
        ...this.yearScope(dto.academicYearId),
        ...(requested ? { id: { in: requested } } : {}),
        ...(canAll
          ? {}
          : { subjectAssignments: { some: { teacherId: user.userId } } }),
      },
      include: {
        academicYear: true,
        advisor: { select: { fullName: true } },
        subjectAssignments: {
          where: canAll ? undefined : { teacherId: user.userId },
          include: { subject: { select: { name: true } } },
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
      orderBy: [{ level: 'asc' }, { grade: 'asc' }, { section: 'asc' }],
    });

    if (classrooms.length === 0) {
      if (requested && !canAll) {
        throw new ForbiddenException(
          'No tienes asignación en los cursos solicitados.',
        );
      }
      throw new NotFoundException('No hay cursos para exportar.');
    }
    if (requested && !canAll && classrooms.length < requested.length) {
      throw new ForbiddenException(
        'Solicitaste cursos donde no dictas clases.',
      );
    }

    // Días hábiles (lunes a viernes) del rango + feriados
    const holidays = await holidaysBetween(this.prisma, start, end);
    const holidayMap = new Map(holidays.map((h) => [dayKey(h.date), h.name]));

    const days: AttendanceSheetDay[] = [];
    for (let d = start; d <= end; d = addDays(d, 1)) {
      const dow = d.getUTCDay();
      if (dow === 0 || dow === 6) continue;
      days.push({
        key: dayKey(d),
        day: dayKey(d).slice(8, 10),
        dow: DOW[dow],
        holiday: holidayMap.get(dayKey(d)) ?? null,
      });
    }
    if (days.length === 0) {
      throw new BadRequestException(
        'El período elegido solo contiene fines de semana.',
      );
    }

    // Docente: solo períodos de sus propias clases en cada curso
    const ownSlots = canAll
      ? []
      : await this.prisma.scheduleSlot.findMany({
          where: { teacherId: user.userId },
          select: { classroomId: true, classPeriodId: true },
        });
    const ownPeriodsByClassroom = new Map<string, Set<string>>();
    for (const s of ownSlots) {
      if (!ownPeriodsByClassroom.has(s.classroomId)) {
        ownPeriodsByClassroom.set(s.classroomId, new Set());
      }
      ownPeriodsByClassroom.get(s.classroomId)!.add(s.classPeriodId);
    }

    const [institution, emitter] = await Promise.all([
      this.institutionConfig.getOrNull(),
      this.prisma.user.findUnique({
        where: { id: user.userId },
        select: { fullName: true },
      }),
    ]);

    const result: AttendanceSheetClassroom[] = [];

    for (const c of classrooms) {
      const enrollmentIds = c.enrollments.map((e) => e.id);
      const records = await this.prisma.attendanceRecord.findMany({
        where: {
          enrollmentId: { in: enrollmentIds },
          date: { gte: start, lte: end },
        },
        select: {
          enrollmentId: true,
          classPeriodId: true,
          teacherAssignmentId: true,
          date: true,
          status: true,
          classPeriod: { select: { order: true } },
        },
      });

      const ownAssignmentIds = new Set(c.subjectAssignments.map((a) => a.id));
      const ownPeriods = ownPeriodsByClassroom.get(c.id) ?? new Set<string>();
      const visible = canAll
        ? records
        : records.filter(
            (r) =>
              (r.teacherAssignmentId &&
                ownAssignmentIds.has(r.teacherAssignmentId)) ||
              ownPeriods.has(r.classPeriodId),
          );

      // enrollmentId -> dayKey -> registros del día (estado + orden del periodo)
      const byStudent = new Map<
        string,
        Map<string, { status: string; order: number }[]>
      >();
      for (const r of visible) {
        const k = dayKey(r.date);
        if (!byStudent.has(r.enrollmentId)) {
          byStudent.set(r.enrollmentId, new Map());
        }
        const m = byStudent.get(r.enrollmentId)!;
        m.set(k, [
          ...(m.get(k) ?? []),
          { status: r.status, order: r.classPeriod?.order ?? 0 },
        ]);
      }

      const students: AttendanceSheetStudent[] = c.enrollments.map((en) => {
        const m = byStudent.get(en.id);
        const codes: Record<string, string> = {};
        let present = 0;
        let late = 0;
        let absent = 0;
        let excused = 0;

        for (const d of days) {
          if (d.holiday) continue;
          const statuses = m?.get(d.key);
          if (!statuses?.length) {
            codes[d.key] = '-';
            continue;
          }
          // Regla única del día (ver day-status.ts):
          //  F = ausente en todos los periodos · A = ausencia parcial/fuga
          //  L = atraso en su primer periodo · J = licencia · P = presente
          const day = classifyDay(statuses);
          const code =
            day === 'ABSENT'
              ? 'F'
              : day === 'PARTIAL' || day === 'ESCAPE'
                ? 'A'
                : day === 'EXCUSED'
                  ? 'J'
                  : day === 'LATE'
                    ? 'L'
                    : 'P';
          codes[d.key] = code;
          if (code === 'P') present++;
          else if (code === 'L' || code === 'A') late++; // la ausencia parcial suma en ATR
          else if (code === 'F') absent++;
          else excused++;
        }

        const counted = present + late + absent + excused;
        const s = en.student;
        return {
          fullName: `${s.lastNamePaterno ?? ''} ${s.lastNameMaterno ?? ''} ${s.names}`
            .replace(/\s+/g, ' ')
            .trim(),
          rude: s.rudeCode,
          codes,
          present,
          late,
          absent,
          excused,
          percent: counted
            ? Math.round(((present + late + excused) / counted) * 100)
            : null,
        };
      });

      result.push({
        title: `${cap(c.grade)} "${c.section}"`,
        level: cap(c.level),
        shift: SHIFT_LABEL[c.shift] ?? cap(c.shift),
        advisorName: c.advisor?.fullName ?? null,
        scopeLabel: canAll
          ? null
          : `Materias: ${[...new Set(c.subjectAssignments.map((a) => a.subject.name))].join(', ')}`,
        days,
        students,
      });
    }

    const data: AttendanceSheetData = {
      institution: {
        name: institution?.name ?? 'Unidad Educativa',
        rueCode: institution?.rueCode,
        district: institution?.district,
        municipality: institution?.municipality,
        // Gestión cerrada: firma quien la cerró, aunque hoy el titular sea otro.
        directorName: directorNameFor(classrooms[0]?.academicYear, (institution as any)?.director?.fullName),
      },
      periodTitle: `PLANILLA DE ASISTENCIA — ${title}`,
      rangeLabel:
        dayKey(start) === dayKey(end)
          ? fmt(start)
          : `Del ${fmt(start)} al ${fmt(end)}`,
      yearLabel: String(classrooms[0].academicYear.year),
      isPartial: !canAll,
      partialTeacherName: !canAll ? (emitter?.fullName ?? undefined) : undefined,
      classrooms: result,
      emittedBy: emitter?.fullName ?? 'Usuario del sistema',
      emittedAt: new Intl.DateTimeFormat('es-BO', {
        timeZone: 'America/La_Paz',
        dateStyle: 'short',
        timeStyle: 'short',
      }).format(new Date()),
      logoPath: this.resolveLogo(),
    };

    const buffer = await renderToBuffer(
      React.createElement(AttendanceSheetPdf, { data }) as any,
    );

    const scope =
      result.length === 1
        ? `${result[0].title}`.replace(/[^\w]+/g, '_')
        : `${result.length}_cursos`;
    const fileName = `Asistencia_${scope}_${dayKey(start)}${
      dayKey(start) === dayKey(end) ? '' : `_a_${dayKey(end)}`
    }.pdf`;

    return {
      buffer: Buffer.from(buffer),
      fileName,
      summary: `${result.length} curso(s) · ${data.rangeLabel}`,
    };
  }

  private resolveLogo(): string | null {
    const p = path.join(process.cwd(), 'assets', 'logo.png');
    return fs.existsSync(p) ? p : null;
  }
}
