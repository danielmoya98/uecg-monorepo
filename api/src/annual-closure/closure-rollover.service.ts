import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  AcademicStatus,
  ContinuityStatus,
  EducationLevel,
  EnrollmentStatus,
  EnrollmentType,
  PromotionStatus,
  SchoolGrade,
  Shift,
} from '../../prisma/generated/client';
import { classroomLabel } from './closure-wizard.service';

/**
 * Cierre de gestión, segunda parte: quién continúa, qué cursos y paralelos
 * abrir la gestión siguiente (Dirección los aprueba) y el paso de curso.
 *
 * Reglas (RM 0001/2026): la inscripción se renueva sola (art. 16); un paralelo
 * se abre con 21 estudiantes como mínimo, hasta 3 por grado, con 30 en
 * Primaria y 35 en Secundaria como máximo por paralelo.
 */

const GRADES: SchoolGrade[] = [
  SchoolGrade.PRIMERO,
  SchoolGrade.SEGUNDO,
  SchoolGrade.TERCERO,
  SchoolGrade.CUARTO,
  SchoolGrade.QUINTO,
  SchoolGrade.SEXTO,
];
const LEVEL_ORDER: EducationLevel[] = [EducationLevel.INICIAL, EducationLevel.PRIMARIA, EducationLevel.SECUNDARIA];
export const SECTION_CAP: Record<EducationLevel, number> = { INICIAL: 25, PRIMARIA: 30, SECUNDARIA: 35 };
export const MIN_PER_SECTION = 21;
export const MAX_SECTIONS = 3;
const SECTIONS = ['A', 'B', 'C', 'D', 'E', 'F'];

const studentName = (s: { names: string; lastNamePaterno: string | null; lastNameMaterno: string | null }) =>
  [s.lastNamePaterno, s.lastNameMaterno, s.names].filter(Boolean).join(' ');

export function nextGrade(level: EducationLevel, grade: SchoolGrade): { level: EducationLevel; grade: SchoolGrade } | null {
  const i = GRADES.indexOf(grade);
  if (level === EducationLevel.PRIMARIA && grade === SchoolGrade.SEXTO)
    return { level: EducationLevel.SECUNDARIA, grade: SchoolGrade.PRIMERO };
  if (level === EducationLevel.SECUNDARIA && grade === SchoolGrade.SEXTO) return null;
  if (level === EducationLevel.INICIAL && grade === SchoolGrade.SEGUNDO)
    return { level: EducationLevel.PRIMARIA, grade: SchoolGrade.PRIMERO };
  return i >= 0 && i < GRADES.length - 1 ? { level, grade: GRADES[i + 1] } : null;
}

/** Paralelos sugeridos: los necesarios para no pasar el cupo, sin abrir uno con menos de 21. */
export function proposeSections(total: number, cap: number) {
  if (total === 0) return 1; // curso vacío: se abre uno para recibir inscripciones nuevas
  let n = Math.min(MAX_SECTIONS, Math.ceil(total / cap));
  while (n > 1 && total / n < MIN_PER_SECTION) n--;
  return n;
}

const targetKey = (t: { level: string; grade: string; shift: string }) => `${t.level}|${t.grade}|${t.shift}`;
const sortTargets = <T extends { level: EducationLevel; grade: SchoolGrade; shift: Shift }>(a: T, b: T) =>
  a.shift.localeCompare(b.shift) ||
  LEVEL_ORDER.indexOf(a.level) - LEVEL_ORDER.indexOf(b.level) ||
  GRADES.indexOf(a.grade) - GRADES.indexOf(b.grade);

/**
 * Gestión que muestra el asistente: la activa; pero si la activa todavía no
 * empezó y la anterior ya se cerró, el cierre recién terminado (así la
 * directora ve el resultado hasta que arranquen las clases).
 */
export async function closureYearId(prisma: PrismaService, academicYearId?: string): Promise<string | null> {
  if (academicYearId) return academicYearId;
  const active = await prisma.academicYear.findFirst({
    where: { status: AcademicStatus.ACTIVE },
    select: { id: true, year: true, startDate: true },
  });
  if (!active) return null;
  if (active.startDate > new Date()) {
    const prev = await prisma.academicYear.findUnique({ where: { year: active.year - 1 }, select: { id: true, status: true } });
    if (prev?.status === AcademicStatus.CLOSED) return prev.id;
  }
  return active.id;
}

/**
 * Una gestión cerrada es solo consulta: repetir un paso del cierre (promedios,
 * dictamen, continuidad, cursos) cambiaría resultados ya comunicados a las familias.
 */
export function assertClosureOpen(year: { year: number; status: AcademicStatus }) {
  if (year.status === AcademicStatus.CLOSED)
    throw new ConflictException(`La gestión ${year.year} ya está cerrada: el cierre terminó y solo se puede consultar.`);
}

type Year = { id: string; year: number; status: AcademicStatus; continuityConfirmedAt: Date | null };

@Injectable()
export class ClosureRolloverService {
  constructor(private readonly prisma: PrismaService) {}

  private async years(academicYearId?: string) {
    const select = { id: true, year: true, status: true, continuityConfirmedAt: true } as const;
    const id = await closureYearId(this.prisma, academicYearId);
    const year: Year | null = id ? await this.prisma.academicYear.findUnique({ where: { id }, select }) : null;
    if (!year) throw new NotFoundException('No hay una gestión escolar activa para cerrar.');
    const next: Year | null = await this.prisma.academicYear.findUnique({ where: { year: year.year + 1 }, select });
    return { year, next };
  }

  private requireNext(year: Year, next: Year | null): Year {
    if (!next) throw new BadRequestException(`Primero crea la gestión ${year.year + 1}.`);
    if (next.status === AcademicStatus.CLOSED) throw new ConflictException(`La gestión ${next.year} está cerrada.`);
    return next;
  }

  /** Inscritos de la gestión con lo necesario para continuidad, proyección y paso de curso. */
  private enrolled(yearId: string) {
    return this.prisma.enrollment.findMany({
      where: { academicYearId: yearId, status: EnrollmentStatus.INSCRITO },
      select: {
        id: true,
        studentId: true,
        promotionStatus: true,
        continuity: true,
        continuityReason: true,
        student: { select: { names: true, lastNamePaterno: true, lastNameMaterno: true } },
        classroom: { select: { id: true, level: true, grade: true, section: true, shift: true } },
        nextEnrollment: { select: { id: true, classroomId: true } },
      },
      orderBy: [{ student: { lastNamePaterno: 'asc' } }, { student: { lastNameMaterno: 'asc' } }, { student: { names: 'asc' } }],
    });
  }

  // ===========================================================
  // CONTINUIDAD
  // ===========================================================

  async getContinuity(academicYearId?: string) {
    const { year, next } = await this.years(academicYearId);
    const rows = await this.enrolled(year.id);
    return {
      academicYear: { id: year.id, year: year.year },
      nextYear: next && { id: next.id, year: next.year, status: next.status },
      confirmedAt: year.continuityConfirmedAt,
      leaves: rows.filter((r) => r.continuity === ContinuityStatus.LEAVES).length,
      continues: rows.filter((r) => r.continuity === ContinuityStatus.CONTINUES).length,
      students: rows
        .map((r) => ({
          enrollmentId: r.id,
          name: studentName(r.student),
          classroomId: r.classroom.id,
          classroom: classroomLabel(r.classroom),
          level: r.classroom.level,
          grade: r.classroom.grade,
          promotionStatus: r.promotionStatus,
          continuity: r.continuity,
          reason: r.continuityReason,
          movedToNextYear: !!r.nextEnrollment,
        }))
        .sort(
          (a, b) =>
            LEVEL_ORDER.indexOf(a.level) - LEVEL_ORDER.indexOf(b.level) ||
            GRADES.indexOf(a.grade) - GRADES.indexOf(b.grade) ||
            a.classroom.localeCompare(b.classroom),
        ),
    };
  }

  async setContinuity(
    academicYearId: string | undefined,
    items: { enrollmentId: string; continuity: ContinuityStatus; reason?: string }[],
  ) {
    const { year } = await this.years(academicYearId);
    assertClosureOpen(year);
    for (const i of items) {
      if (i.continuity === ContinuityStatus.LEAVES && !i.reason?.trim())
        throw new BadRequestException('Indica el motivo de cada estudiante que no continúa.');
    }
    const current = await this.prisma.enrollment.findMany({
      where: { id: { in: items.map((i) => i.enrollmentId) }, academicYearId: year.id, status: EnrollmentStatus.INSCRITO },
      select: { id: true, nextEnrollment: { select: { id: true } } },
    });
    if (current.length !== items.length)
      throw new BadRequestException(`Algún estudiante no está inscrito en la gestión ${year.year}.`);
    if (current.some((c) => c.nextEnrollment))
      throw new ConflictException('Ese estudiante ya pasó de curso: deshaz el paso de curso para cambiar su continuidad.');

    await this.prisma.$transaction([
      ...items.map((i) =>
        this.prisma.enrollment.update({
          where: { id: i.enrollmentId },
          data: {
            continuity: i.continuity,
            continuityReason: i.continuity === ContinuityStatus.LEAVES ? i.reason!.trim() : null,
          },
        }),
      ),
      // Cambió la lista: hay que volver a confirmarla.
      this.prisma.academicYear.update({ where: { id: year.id }, data: { continuityConfirmedAt: null } }),
    ]);
    return this.getContinuity(year.id);
  }

  async confirmContinuity(academicYearId?: string) {
    const { year } = await this.years(academicYearId);
    assertClosureOpen(year);
    await this.prisma.academicYear.update({ where: { id: year.id }, data: { continuityConfirmedAt: new Date() } });
    return this.getContinuity(year.id);
  }

  // ===========================================================
  // PROYECCIÓN DE CURSOS Y PARALELOS
  // ===========================================================

  async getProjection(academicYearId?: string) {
    const { year, next } = await this.years(academicYearId);
    const [rows, nextClassrooms] = await Promise.all([
      this.enrolled(year.id),
      next
        ? this.prisma.classroom.findMany({
            where: { academicYearId: next.id },
            select: {
              id: true, level: true, grade: true, section: true, shift: true, capacity: true,
              enrollments: {
                where: { status: { notIn: [EnrollmentStatus.RETIRADO, EnrollmentStatus.TRASLADO, EnrollmentStatus.RECHAZADO] } },
                select: { sourceEnrollmentId: true },
              },
            },
            orderBy: { section: 'asc' },
          })
        : Promise.resolve([]),
    ]);

    type Row = {
      level: EducationLevel; grade: SchoolGrade; shift: Shift;
      promoted: number; retained: number; pendingDictamen: number; newEnrollments: number;
    };
    const targets = new Map<string, Row>();
    const touch = (level: EducationLevel, grade: SchoolGrade, shift: Shift) => {
      const k = targetKey({ level, grade, shift });
      if (!targets.has(k)) targets.set(k, { level, grade, shift, promoted: 0, retained: 0, pendingDictamen: 0, newEnrollments: 0 });
      return targets.get(k)!;
    };

    // Todos los grados de cada nivel y turno que ya tiene el colegio: así se ve el curso que queda vacío.
    const levelsShifts = new Set(rows.map((r) => `${r.classroom.level}|${r.classroom.shift}`));
    for (const ls of levelsShifts) {
      const [level, shift] = ls.split('|') as [EducationLevel, Shift];
      for (const g of level === EducationLevel.INICIAL ? GRADES.slice(0, 2) : GRADES) touch(level, g, shift);
    }

    let graduates = 0;
    let leaving = 0;
    for (const r of rows) {
      if (r.continuity === ContinuityStatus.LEAVES) { leaving++; continue; }
      const c = r.classroom;
      if (r.promotionStatus === PromotionStatus.EGRESADO) { graduates++; continue; }
      if (r.promotionStatus === PromotionStatus.RETENIDO) { touch(c.level, c.grade, c.shift).retained++; continue; }
      const to = nextGrade(c.level, c.grade);
      if (!to) { graduates++; continue; } // 6.º de Secundaria sin dictamen: egresaría
      const t = touch(to.level, to.grade, c.shift);
      if (r.promotionStatus === PromotionStatus.PROMOVIDO) t.promoted++;
      else t.pendingDictamen++;
    }

    const existingByTarget = new Map<string, typeof nextClassrooms>();
    for (const c of nextClassrooms) {
      const k = targetKey(c);
      existingByTarget.set(k, [...(existingByTarget.get(k) ?? []), c]);
      const t = touch(c.level, c.grade, c.shift);
      t.newEnrollments += c.enrollments.filter((e) => !e.sourceEnrollmentId).length;
    }

    const courses = [...targets.values()].sort(sortTargets).map((t) => {
      const cap = SECTION_CAP[t.level];
      const total = t.promoted + t.retained + t.pendingDictamen + t.newEnrollments;
      const proposedSections = proposeSections(total, cap);
      const existing = (existingByTarget.get(targetKey(t)) ?? []).map((c) => ({
        id: c.id, section: c.section, capacity: c.capacity, enrolled: c.enrollments.length,
      }));
      const warnings: string[] = [];
      if (total === 0)
        warnings.push(
          `Queda vacío: nadie pasa a este curso. Se llena con inscripciones nuevas en la gestión ${year.year + 1} (Inscripciones → elegir la gestión ${year.year + 1}).`,
        );
      else if (total < MIN_PER_SECTION)
        warnings.push(`Solo ${total} estudiante(s): por debajo de 21, abrir el paralelo necesita autorización de la Dirección Distrital.`);
      if (total > MAX_SECTIONS * cap)
        warnings.push(`${total} estudiantes superan el máximo de ${MAX_SECTIONS} paralelos de ${cap}.`);
      else if (total > proposedSections * cap)
        warnings.push(
          `${total} estudiantes pasan el tope de ${cap} por paralelo, pero al dividirlos quedarían menos de 21 en cada uno. ` +
            'Decide: un paralelo sobre el tope o dos con autorización de la Dirección Distrital.',
        );
      return {
        key: targetKey(t),
        level: t.level,
        grade: t.grade,
        shift: t.shift,
        label: classroomLabel({ ...t, section: '' }).replace('  ', ' '),
        promoted: t.promoted,
        retained: t.retained,
        pendingDictamen: t.pendingDictamen,
        newEnrollments: t.newEnrollments,
        total,
        capacityPerSection: cap,
        proposedSections,
        existing,
        empty: total === 0,
        warnings,
      };
    });

    return {
      academicYear: { id: year.id, year: year.year },
      nextYear: next && { id: next.id, year: next.year, status: next.status },
      provisional: rows.some((r) => r.promotionStatus === PromotionStatus.PENDING),
      graduates,
      leaving,
      courses,
      rules: { minPerSection: MIN_PER_SECTION, maxSections: MAX_SECTIONS, caps: SECTION_CAP },
    };
  }

  /** Crea los paralelos que Dirección aprobó. Nunca borra cursos existentes. */
  async applyProjection(
    academicYearId: string | undefined,
    courses: { level: EducationLevel; grade: SchoolGrade; shift: Shift; sections: number }[],
  ) {
    const { year, next: n } = await this.years(academicYearId);
    assertClosureOpen(year);
    const next = this.requireNext(year, n);
    const existing = await this.prisma.classroom.findMany({
      where: { academicYearId: next.id },
      select: { level: true, grade: true, shift: true, section: true },
    });
    const data: { academicYearId: string; level: EducationLevel; grade: SchoolGrade; shift: Shift; section: string; capacity: number }[] = [];
    for (const c of courses) {
      if (c.sections < 0 || c.sections > SECTIONS.length) throw new BadRequestException('Cantidad de paralelos no válida.');
      const have = existing.filter((e) => targetKey(e) === targetKey(c)).map((e) => e.section);
      const missing = Math.max(0, c.sections - have.length);
      for (const s of SECTIONS.filter((x) => !have.includes(x)).slice(0, missing)) {
        data.push({ academicYearId: next.id, level: c.level, grade: c.grade, shift: c.shift, section: s, capacity: SECTION_CAP[c.level] });
      }
    }
    const created = data.length ? (await this.prisma.classroom.createMany({ data, skipDuplicates: true })).count : 0;
    return {
      created,
      message: created
        ? `Se crearon ${created} curso(s) en la gestión ${next.year}. Falta asignar docentes y materias en Carga Horaria ${next.year}.`
        : 'No había cursos nuevos que crear.',
    };
  }

  // ===========================================================
  // PASO DE CURSO
  // ===========================================================

  /**
   * Arma a qué curso va cada estudiante: mismo paralelo si existe y tiene
   * lugar; si no, el paralelo con menos estudiantes.
   */
  private async plan(year: Year, next: Year) {
    const [rows, classrooms, nextEnrolled] = await Promise.all([
      this.enrolled(year.id),
      this.prisma.classroom.findMany({
        where: { academicYearId: next.id },
        select: {
          id: true, level: true, grade: true, section: true, shift: true, capacity: true,
          _count: { select: { enrollments: { where: { status: { notIn: [EnrollmentStatus.RETIRADO, EnrollmentStatus.TRASLADO, EnrollmentStatus.RECHAZADO] } } } } },
        },
        orderBy: { section: 'asc' },
      }),
      this.prisma.enrollment.findMany({ where: { academicYearId: next.id }, select: { studentId: true } }),
    ]);
    const alreadyInNext = new Set(nextEnrolled.map((e) => e.studentId));
    const load = new Map(classrooms.map((c) => [c.id, c._count.enrollments]));
    const byTarget = new Map<string, typeof classrooms>();
    for (const c of classrooms) byTarget.set(targetKey(c), [...(byTarget.get(targetKey(c)) ?? []), c]);

    const moves: {
      sourceEnrollmentId: string; studentId: string; name: string; outcome: PromotionStatus;
      from: string; toClassroomId: string; to: string; overCapacity: boolean;
    }[] = [];
    const unassigned: { enrollmentId: string; name: string; from: string; reason: string }[] = [];
    const graduates: { enrollmentId: string; name: string; from: string }[] = [];
    const leaving: { enrollmentId: string; name: string; from: string; reason: string | null }[] = [];
    const pending: { enrollmentId: string; name: string; from: string }[] = [];
    let alreadyMoved = 0;

    // Cuántos llegan a cada curso destino: con varios paralelos se reparte parejo
    // (cada uno hasta su parte justa) y se respeta la letra mientras quepa.
    const destinationOf = (r: (typeof rows)[number]) => {
      const c = r.classroom;
      const to = r.promotionStatus === PromotionStatus.RETENIDO ? { level: c.level, grade: c.grade } : nextGrade(c.level, c.grade);
      return to && targetKey({ ...to, shift: c.shift });
    };
    const incoming = new Map<string, number>();
    for (const r of rows) {
      if (r.nextEnrollment || r.continuity === ContinuityStatus.LEAVES || alreadyInNext.has(r.studentId)) continue;
      if (r.promotionStatus !== PromotionStatus.PROMOVIDO && r.promotionStatus !== PromotionStatus.RETENIDO) continue;
      const k = destinationOf(r);
      if (k) incoming.set(k, (incoming.get(k) ?? 0) + 1);
    }
    const fairShare = new Map<string, number>();
    for (const [k, list] of byTarget) {
      const total = (incoming.get(k) ?? 0) + list.reduce((n, c) => n + load.get(c.id)!, 0);
      fairShare.set(k, Math.ceil(total / list.length));
    }

    // Orden por curso de origen para que cada paralelo pase junto.
    const ordered = [...rows].sort((a, b) => sortTargets(a.classroom, b.classroom) || a.classroom.section.localeCompare(b.classroom.section));
    for (const r of ordered) {
      const name = studentName(r.student);
      const from = classroomLabel(r.classroom);
      if (r.nextEnrollment) { alreadyMoved++; continue; }
      if (r.continuity === ContinuityStatus.LEAVES) { leaving.push({ enrollmentId: r.id, name, from, reason: r.continuityReason }); continue; }
      if (r.promotionStatus === PromotionStatus.EGRESADO) { graduates.push({ enrollmentId: r.id, name, from }); continue; }
      if (r.promotionStatus === PromotionStatus.PENDING) { pending.push({ enrollmentId: r.id, name, from }); continue; }
      if (alreadyInNext.has(r.studentId)) {
        unassigned.push({ enrollmentId: r.id, name, from, reason: `Ya tiene una inscripción en ${next.year}.` });
        continue;
      }
      const c = r.classroom;
      const to = r.promotionStatus === PromotionStatus.RETENIDO ? { level: c.level, grade: c.grade } : nextGrade(c.level, c.grade);
      if (!to) { graduates.push({ enrollmentId: r.id, name, from }); continue; }
      const options = byTarget.get(targetKey({ ...to, shift: c.shift })) ?? [];
      if (!options.length) {
        unassigned.push({
          enrollmentId: r.id, name, from,
          reason: `No existe ${classroomLabel({ ...to, section: '' }).replace('  ', ' ')} en ${next.year}: créalo en el paso anterior.`,
        });
        continue;
      }
      const free = (x: (typeof options)[number]) => x.capacity - load.get(x.id)!;
      const share = fairShare.get(targetKey({ ...to, shift: c.shift }))!;
      const same = options.find((o) => o.section === c.section && free(o) > 0 && load.get(o.id)! < share);
      const target = same ?? [...options].sort((a, b) => load.get(a.id)! - load.get(b.id)! || a.section.localeCompare(b.section))[0];
      const overCapacity = free(target) <= 0;
      load.set(target.id, load.get(target.id)! + 1);
      moves.push({
        sourceEnrollmentId: r.id, studentId: r.studentId, name, outcome: r.promotionStatus, from,
        toClassroomId: target.id, to: classroomLabel(target), overCapacity,
      });
    }

    const destinations = classrooms
      .map((c) => ({
        classroomId: c.id,
        label: classroomLabel(c),
        level: c.level, grade: c.grade, shift: c.shift,
        before: c._count.enrollments,
        incoming: moves.filter((m) => m.toClassroomId === c.id).length,
        capacity: c.capacity,
      }))
      .sort((a, b) => sortTargets(a, b) || a.label.localeCompare(b.label));

    return { moves, unassigned, graduates, leaving, pending, alreadyMoved, destinations };
  }

  async previewRollover(academicYearId?: string) {
    const { year, next: n } = await this.years(academicYearId);
    const next = this.requireNext(year, n);
    const p = await this.plan(year, next);
    return {
      academicYear: { id: year.id, year: year.year },
      nextYear: { id: next.id, year: next.year, status: next.status },
      continuityConfirmed: !!year.continuityConfirmedAt,
      ...p,
      overCapacity: p.destinations.filter((d) => d.before + d.incoming > d.capacity).map((d) => d.label),
    };
  }

  async executeRollover(academicYearId?: string) {
    const { year, next: n } = await this.years(academicYearId);
    assertClosureOpen(year);
    const next = this.requireNext(year, n);
    if (!year.continuityConfirmedAt) throw new BadRequestException('Primero confirma quién continúa.');
    const p = await this.plan(year, next);
    if (p.pending.length) throw new BadRequestException(`${p.pending.length} estudiante(s) no tienen dictamen.`);
    if (p.unassigned.length)
      throw new BadRequestException(`${p.unassigned.length} estudiante(s) no tienen curso de destino. Revisa la vista previa.`);
    if (!p.moves.length) throw new BadRequestException('No hay estudiantes por pasar de curso.');

    // La ficha RUDE pasa como base; la familia la actualiza en la gestión nueva.
    const rudes = await this.prisma.rudeRecord.findMany({ where: { enrollmentId: { in: p.moves.map((m) => m.sourceEnrollmentId) } } });
    const rudeBySource = new Map(rudes.map((r) => [r.enrollmentId, r]));

    await this.prisma.$transaction(
      async (tx) => {
        for (const m of p.moves) {
          const created = await tx.enrollment.create({
            data: {
              studentId: m.studentId,
              classroomId: m.toClassroomId,
              academicYearId: next.id,
              enrollmentType: EnrollmentType.ANTIGUO,
              status: EnrollmentStatus.INSCRITO, // renovación automática (RM art. 16)
              sourceEnrollmentId: m.sourceEnrollmentId,
            },
            select: { id: true },
          });
          await tx.enrollment.update({ where: { id: m.sourceEnrollmentId }, data: { promotedClassroomId: m.toClassroomId } });
          const rude = rudeBySource.get(m.sourceEnrollmentId);
          if (rude) {
            const { id: _id, enrollmentId: _e, ...rest } = rude as any;
            delete rest.createdAt;
            delete rest.updatedAt;
            await tx.rudeRecord.create({ data: { ...rest, enrollmentId: created.id } });
          }
        }
      },
      { timeout: 120_000 },
    );

    return {
      moved: p.moves.length,
      promoted: p.moves.filter((m) => m.outcome === PromotionStatus.PROMOVIDO).length,
      retained: p.moves.filter((m) => m.outcome === PromotionStatus.RETENIDO).length,
      graduates: p.graduates.length,
      leaving: p.leaving.length,
      message: `${p.moves.length} estudiante(s) quedaron inscritos en ${next.year}.`,
    };
  }

  /** Deshace el paso de curso mientras la gestión nueva no tenga notas ni asistencia. */
  async undoRollover(academicYearId?: string) {
    const { year, next: n } = await this.years(academicYearId);
    const next = this.requireNext(year, n);
    if (next.status !== AcademicStatus.PLANNING)
      throw new ConflictException(`La gestión ${next.year} ya está activa: el paso de curso no se puede deshacer.`);
    const where = { academicYearId: next.id, sourceEnrollment: { academicYearId: year.id } };
    const used = await this.prisma.enrollment.count({
      where: {
        ...where,
        OR: [
          { grades: { some: {} } },
          { attendanceRecords: { some: {} } },
          { attendanceJustifications: { some: {} } },
          { continuousAssessmentScores: { some: {} } },
          { annualSubjectSummaries: { some: {} } },
          { updateRequests: { some: {} } },
          { observations: { some: {} } },
        ],
      },
    });
    if (used) throw new ConflictException(`${used} inscripción(es) de ${next.year} ya tienen notas, asistencia, solicitudes u observaciones.`);

    const [, removed] = await this.prisma.$transaction([
      this.prisma.enrollment.updateMany({ where: { academicYearId: year.id }, data: { promotedClassroomId: null } }),
      this.prisma.enrollment.deleteMany({ where }),
    ]);
    return { removed: removed.count, message: `Se quitaron ${removed.count} inscripción(es) de ${next.year}.` };
  }

  /** Resumen para el asistente. */
  async summary(year: Year, next: Year | null, dictamenDone: boolean) {
    const rows = await this.enrolled(year.id);
    const leaves = rows.filter((r) => r.continuity === ContinuityStatus.LEAVES).length;
    const moved = rows.filter((r) => r.nextEnrollment).length;
    const eligible = rows.filter(
      (r) =>
        r.continuity === ContinuityStatus.CONTINUES &&
        (r.promotionStatus === PromotionStatus.PROMOVIDO || r.promotionStatus === PromotionStatus.RETENIDO) &&
        !(r.promotionStatus === PromotionStatus.PROMOVIDO && !nextGrade(r.classroom.level, r.classroom.grade)),
    ).length;
    let missingCourses = 0;
    let emptyCourses = 0;
    if (next) {
      const projection = await this.getProjection(year.id);
      missingCourses = projection.courses.filter((c) => c.existing.length === 0).length;
      emptyCourses = projection.courses.filter((c) => c.empty).length;
    }
    return { total: rows.length, leaves, moved, eligible, missingCourses, emptyCourses, dictamenDone };
  }
}
