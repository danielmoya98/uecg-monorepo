import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PrismaService } from '../prisma/prisma.service';
import type { CopyContinuousItemsDto } from './dto/copy-continuous-items.dto';
import { CreateContinuousItemDto } from './dto/create-continuous-item.dto';
import {
  RecordContinuousScoresDto,
  ScoreEntryStatus,
} from './dto/record-continuous-scores.dto';
import { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { SystemPermissions } from '../auth/constants/permissions.constant';
import {
  AssessmentDimension,
  ContinuousItemKind,
  ContinuousScoreStatus,
  GradingMode,
} from '../../prisma/generated/client';
import { GradeExtensionsService } from './grade-extensions.service';
import { assertGradeAccess, GradeAccessMode, isGradePowerUser } from './grade-access';
import { todayInBolivia } from '../calendar-seasons/calendar-seasons.service';
import { utcDate } from '../teacher-assignments/substitution-coverage';

/** Puntaje máximo oficial de cada dimensión (Ser 10, Saber 45, Hacer 40, Autoevaluación 5). */
export const DIMENSION_MAX: Record<AssessmentDimension, number> = {
  SER: 10,
  SABER: 45,
  HACER: 40,
  AUTOEVALUACION: 5,
};

const ACTIVE_ENROLLMENT = ['INSCRITO', 'OBSERVADO', 'REVISION_SIE'] as const;

/** Misma actividad: igual título, dimensión y fecha. */
const itemKey = (i: { title: string; dimension: string; activityDate: Date | string }) =>
  [i.title.trim().toLowerCase(), i.dimension, new Date(i.activityDate).toISOString().slice(0, 10)].join('|');

interface ItemForAverage {
  dimension: AssessmentDimension;
  maxScore: number;
  scores: Array<{ enrollmentId: string; score: number; status: ContinuousScoreStatus }>;
}

/**
 * Puntaje de una dimensión para un estudiante:
 * cada actividad se lleva a porcentaje (entregó → su nota, no entregó → 0;
 * exento o pendiente no entran), se promedia y se escala al máximo oficial.
 * Devuelve null si la dimensión no tiene ninguna actividad evaluada.
 */
export function dimensionScore(
  items: ItemForAverage[],
  enrollmentId: string,
  dimension: AssessmentDimension,
): number | null {
  let total = 0;
  let count = 0;
  for (const item of items) {
    if (item.dimension !== dimension || item.maxScore <= 0) continue;
    const s = item.scores.find((x) => x.enrollmentId === enrollmentId);
    if (!s || s.status === ContinuousScoreStatus.EXEMPT) continue;
    const pct = s.status === ContinuousScoreStatus.NOT_DELIVERED ? 0 : (s.score / item.maxScore) * 100;
    total += pct;
    count++;
  }
  if (count === 0) return null;
  const max = DIMENSION_MAX[dimension];
  return Math.min(Math.round((total / count / 100) * max), max);
}

/** Total y nota final con la misma regla de la planilla (reforzamiento si < 51). */
export function trimesterTotals(
  dims: Array<number | null>,
  recoveryScore: number | null,
) {
  if (dims.every((d) => d === null)) {
    return { totalScore: null, finalScore: null, recoveryScore };
  }
  const totalScore = dims.reduce<number>((a, d) => a + (d ?? 0), 0);
  if (totalScore >= 51) return { totalScore, finalScore: totalScore, recoveryScore: null };
  return {
    totalScore,
    finalScore: recoveryScore !== null ? Math.min(recoveryScore, 51) : totalScore,
    recoveryScore,
  };
}

@Injectable()
export class ContinuousAssessmentService {
  private readonly logger = new Logger(ContinuousAssessmentService.name);

  constructor(
    private prisma: PrismaService,
    private extensions: GradeExtensionsService,
    private events: EventEmitter2,
  ) {}

  // ==========================================
  // GUARDAS
  // ==========================================
  /** Titular sin suplencia, o el suplente mientras dure; el titular cubierto solo lee. */
  private verifyOwnership(
    assignment: { id: string; teacherId: string },
    user: AuthenticatedUser,
    mode: GradeAccessMode = 'write',
  ) {
    return assertGradeAccess(this.prisma, assignment, user, mode);
  }

  /** Promedios y resumen de una materia: solo quien puede ver sus notas. */
  async assertCanRead(teacherAssignmentId: string, user: AuthenticatedUser) {
    const assignment = await this.prisma.teacherAssignment.findUnique({
      where: { id: teacherAssignmentId },
      select: { id: true, teacherId: true },
    });
    if (!assignment) throw new NotFoundException('Asignación docente no encontrada.');
    await this.verifyOwnership(assignment, user, 'read');
  }

  /** Modo de calificación de la gestión a la que pertenece el trimestre. */
  async gradingModeOf(trimesterId: string): Promise<GradingMode> {
    const trimester = await this.prisma.trimester.findUnique({
      where: { id: trimesterId },
      select: { academicYear: { select: { gradingMode: true } } },
    });
    if (!trimester) throw new NotFoundException('Trimestre no encontrado.');
    return trimester.academicYear.gradingMode;
  }

  /**
   * Escribir en el cuaderno exige que la gestión use el cuaderno pedagógico y que
   * el trimestre esté abierto (o que el docente tenga una prórroga vigente).
   */
  private async assertCanWrite(
    assignment: { id: string; teacherId: string },
    trimesterId: string,
  ) {
    const trimester = await this.prisma.trimester.findUnique({
      where: { id: trimesterId },
      select: { isOpen: true, academicYear: { select: { gradingMode: true } } },
    });
    if (!trimester) throw new NotFoundException('Trimestre no encontrado.');
    if (trimester.academicYear.gradingMode !== GradingMode.PEDAGOGICAL_NOTEBOOK) {
      throw new BadRequestException(
        'Esta gestión usa la planilla trimestral directa: el cuaderno pedagógico no está habilitado.',
      );
    }
    if (trimester.isOpen) return;
    const extension = await this.extensions.findActiveExtension(
      assignment.teacherId,
      trimesterId,
      assignment.id,
    );
    if (!extension) {
      throw new ForbiddenException(
        'El trimestre está cerrado. Para corregir una nota solicite un cambio a Dirección.',
      );
    }
  }

  // ==========================================
  // ACTIVIDADES
  // ==========================================
  async createItem(dto: CreateContinuousItemDto, user: AuthenticatedUser) {
    const assignment = await this.prisma.teacherAssignment.findUnique({
      where: { id: dto.teacherAssignmentId },
      include: { subject: { select: { name: true } } },
    });
    if (!assignment) {
      throw new NotFoundException('Asignación docente no encontrada.');
    }
    await this.verifyOwnership(assignment, user);
    await this.assertCanWrite(assignment, dto.trimesterId);

    const kind = dto.kind ?? ContinuousItemKind.ACTIVITY;
    if (dto.dueDate && dto.dueDate < dto.activityDate) {
      throw new BadRequestException('La fecha de entrega no puede ser anterior a la de la actividad.');
    }

    const item = await this.prisma.continuousAssessmentItem.create({
      data: {
        teacherAssignmentId: dto.teacherAssignmentId,
        trimesterId: dto.trimesterId,
        dimension: dto.dimension,
        title: dto.title,
        description: dto.description,
        maxScore: dto.maxScore || 100,
        activityDate: new Date(dto.activityDate),
        kind,
        dueDate: kind === ContinuousItemKind.ACTIVITY && dto.dueDate ? new Date(dto.dueDate) : null,
      },
    });

    // Solo las actividades con entrega se avisan a los estudiantes.
    if (kind === ContinuousItemKind.ACTIVITY) {
      this.events.emit('grades.continuous.activity.created', {
        itemId: item.id,
        classroomId: assignment.classroomId,
        subjectName: assignment.subject.name,
        title: item.title,
        dueDate: item.dueDate,
      });
    }
    return item;
  }

  /**
   * Cursos a los que se puede copiar: misma materia y gestión, del mismo docente (o que suple
   * hoy). `blocked` dice por qué no se puede escribir en uno; `items`, lo que ya tiene.
   */
  async copyTargets(teacherAssignmentId: string, trimesterId: string, user: AuthenticatedUser) {
    const source = await this.prisma.teacherAssignment.findUnique({
      where: { id: teacherAssignmentId },
      include: { classroom: { select: { academicYearId: true, grade: true } } },
    });
    if (!source) throw new NotFoundException('Asignación docente no encontrada.');
    await this.verifyOwnership(source, user);

    // Dirección copia entre los cursos del docente de la materia.
    const teacherId = isGradePowerUser(user) ? source.teacherId : user.userId;
    const today = utcDate(todayInBolivia());
    const targets = await this.prisma.teacherAssignment.findMany({
      where: {
        id: { not: source.id },
        subjectId: source.subjectId,
        classroom: { academicYearId: source.classroom.academicYearId },
        OR: [
          { teacherId },
          {
            substitutions: {
              some: {
                substituteTeacherId: teacherId,
                status: 'ACTIVE',
                startDate: { lte: today },
                endDate: { gte: today },
              },
            },
          },
        ],
      },
      select: {
        id: true,
        teacherId: true,
        classroomId: true,
        subject: { select: { name: true } },
        classroom: { select: { level: true, grade: true, section: true, shift: true } },
        continuousAssessmentItems: {
          where: { trimesterId },
          select: { title: true, dimension: true, activityDate: true },
        },
      },
      orderBy: [{ classroom: { grade: 'asc' } }, { classroom: { section: 'asc' } }],
    });

    const result = await Promise.all(
      targets.map(async ({ continuousAssessmentItems, ...target }) => {
        let blocked: string | null = null;
        try {
          await this.verifyOwnership(target, user);
          await this.assertCanWrite(target, trimesterId);
        } catch (error) {
          if (!(error instanceof ForbiddenException || error instanceof BadRequestException)) throw error;
          blocked = error.message;
        }
        return { ...target, blocked, items: continuousAssessmentItems };
      }),
    );
    // Primero los otros paralelos del mismo grado.
    const other = (t: (typeof result)[number]) => Number(t.classroom.grade !== source.classroom.grade);
    return result.sort((a, b) => other(a) - other(b));
  }

  /** Copia actividades sin notas ni entregas. Se guardan todas o ninguna; las repetidas se omiten. */
  async copyItems(dto: CopyContinuousItemsDto, user: AuthenticatedUser) {
    const [targets, sourceItems] = await Promise.all([
      this.copyTargets(dto.teacherAssignmentId, dto.trimesterId, user),
      this.prisma.continuousAssessmentItem.findMany({
        where: { teacherAssignmentId: dto.teacherAssignmentId, trimesterId: dto.trimesterId },
      }),
    ]);
    const itemOf = new Map(sourceItems.map((i) => [i.id, i]));
    const targetOf = new Map(targets.map((t) => [t.id, t]));
    let skipped = 0;

    const plan = dto.targets.map(({ teacherAssignmentId, items }) => {
      const target = targetOf.get(teacherAssignmentId);
      // Quitarlo de la lista evita copiar dos veces al mismo curso.
      targetOf.delete(teacherAssignmentId);
      if (!target) throw new BadRequestException('Uno de los cursos elegidos no es de esta materia o está repetido.');
      if (target.blocked) throw new ForbiddenException(target.blocked);

      const taken = new Set(target.items.map(itemKey));
      const rows = items.flatMap(({ itemId, activityDate, dueDate }) => {
        const item = itemOf.get(itemId);
        if (!item) throw new BadRequestException('Una de las actividades ya no existe. Vuelve a abrir la lista.');
        const due = item.kind === ContinuousItemKind.ACTIVITY ? dueDate : undefined;
        if (due && due < activityDate) {
          throw new BadRequestException(`«${item.title}»: la entrega no puede ser anterior a la actividad.`);
        }
        const key = itemKey({ ...item, activityDate });
        if (taken.has(key)) {
          skipped++;
          return [];
        }
        taken.add(key);
        return [
          {
            teacherAssignmentId,
            trimesterId: dto.trimesterId,
            dimension: item.dimension,
            title: item.title,
            description: item.description,
            maxScore: item.maxScore,
            kind: item.kind,
            activityDate: new Date(activityDate),
            dueDate: due ? new Date(due) : null,
          },
        ];
      });
      return { target, rows };
    });

    const created = await this.prisma.$transaction(
      plan.flatMap(({ rows }) => rows.map((data) => this.prisma.continuousAssessmentItem.create({ data }))),
    );

    // Un solo aviso por curso, aunque se copien varias.
    for (const { target } of plan) {
      const activities = created.filter(
        (i) => i.teacherAssignmentId === target.id && i.kind === ContinuousItemKind.ACTIVITY,
      );
      if (activities.length === 0) continue;
      this.events.emit('grades.continuous.activity.created', {
        itemId: activities[0].id,
        classroomId: target.classroomId,
        subjectName: target.subject.name,
        title: activities[0].title,
        dueDate: activities[0].dueDate,
        others: activities.length - 1,
      });
    }
    return { copied: created.length, skipped };
  }

  async deleteItem(itemId: string, user: AuthenticatedUser) {
    const item = await this.prisma.continuousAssessmentItem.findUnique({
      where: { id: itemId },
      include: { teacherAssignment: true },
    });
    if (!item) {
      throw new NotFoundException('Actividad no encontrada.');
    }
    await this.verifyOwnership(item.teacherAssignment, user);
    await this.assertCanWrite(item.teacherAssignment, item.trimesterId);

    const deleted = await this.prisma.continuousAssessmentItem.delete({
      where: { id: itemId },
    });
    await this.recalculateTrimesterGrades(item.teacherAssignmentId, item.trimesterId, user.userId);
    return deleted;
  }

  /** Actividades de una materia y trimestre con el estado de cada estudiante. */
  async getItemsWithScores(
    teacherAssignmentId: string,
    trimesterId: string,
    user: AuthenticatedUser,
  ) {
    const assignment = await this.prisma.teacherAssignment.findUnique({
      where: { id: teacherAssignmentId },
      include: {
        classroom: {
          include: {
            enrollments: {
              where: { status: { in: [...ACTIVE_ENROLLMENT] } },
              include: { student: true },
              orderBy: [
                { student: { lastNamePaterno: 'asc' } },
                { student: { lastNameMaterno: 'asc' } },
                { student: { names: 'asc' } },
              ],
            },
          },
        },
        subject: true,
      },
    });
    if (!assignment) {
      throw new NotFoundException('Asignación docente no encontrada.');
    }
    await this.verifyOwnership(assignment, user, 'read');

    const [items, gradingMode] = await Promise.all([
      this.prisma.continuousAssessmentItem.findMany({
        where: { teacherAssignmentId, trimesterId },
        include: { scores: true },
        orderBy: { activityDate: 'asc' },
      }),
      this.gradingModeOf(trimesterId),
    ]);

    return {
      gradingMode,
      assignment: {
        id: assignment.id,
        subjectName: assignment.subject.name,
        courseTitle: `${assignment.classroom.grade} ${assignment.classroom.section} (${assignment.classroom.level})`,
      },
      students: assignment.classroom.enrollments.map((e) => ({
        enrollmentId: e.id,
        studentId: e.student.id,
        gender: e.student.gender,
        fullName: `${e.student.lastNamePaterno || ''} ${e.student.lastNameMaterno || ''} ${e.student.names}`.trim(),
        rude: e.student.rudeCode,
      })),
      items,
    };
  }

  /**
   * Registra la entrega y nota de cada estudiante. Estados: DELIVERED (con nota),
   * NOT_DELIVERED (cuenta 0), EXEMPT (no promedia) o PENDING (borra el registro).
   * Recalcula la planilla y avisa al tutor de cada "no entregó" nuevo.
   */
  async saveScores(itemId: string, dto: RecordContinuousScoresDto, user: AuthenticatedUser) {
    const item = await this.prisma.continuousAssessmentItem.findUnique({
      where: { id: itemId },
      include: { teacherAssignment: { include: { subject: { select: { name: true } } } } },
    });
    if (!item) {
      throw new NotFoundException('Actividad no encontrada.');
    }
    await this.verifyOwnership(item.teacherAssignment, user);
    await this.assertCanWrite(item.teacherAssignment, item.trimesterId);

    const newlyNotDelivered: string[] = [];

    const results = await this.prisma.$transaction(async (tx) => {
      const saved: unknown[] = [];
      for (const entry of dto.scores) {
        const status = resolveStatus(entry);
        const key = { itemId_enrollmentId: { itemId, enrollmentId: entry.enrollmentId } };

        if (status === 'PENDING') {
          await tx.continuousAssessmentScore.deleteMany({
            where: { itemId, enrollmentId: entry.enrollmentId },
          });
          continue;
        }
        if (status === ContinuousScoreStatus.DELIVERED && (entry.score === undefined || entry.score === null)) {
          throw new BadRequestException('Indica la nota de cada estudiante que entregó.');
        }
        const score =
          status === ContinuousScoreStatus.DELIVERED
            ? Math.max(0, Math.min(entry.score as number, item.maxScore))
            : 0;

        const previous = await tx.continuousAssessmentScore.findUnique({ where: key });
        const notifyGuardian =
          status === ContinuousScoreStatus.NOT_DELIVERED &&
          item.kind === ContinuousItemKind.ACTIVITY &&
          !previous?.guardianNotifiedAt;

        const row = await tx.continuousAssessmentScore.upsert({
          where: key,
          update: {
            score,
            status,
            notes: entry.notes || null,
            ...(notifyGuardian ? { guardianNotifiedAt: new Date() } : {}),
          },
          create: {
            itemId,
            enrollmentId: entry.enrollmentId,
            score,
            status,
            notes: entry.notes || null,
            guardianNotifiedAt: notifyGuardian ? new Date() : null,
          },
        });
        if (notifyGuardian) newlyNotDelivered.push(entry.enrollmentId);
        saved.push(row);
      }
      return saved;
    });

    await this.recalculateTrimesterGrades(item.teacherAssignmentId, item.trimesterId, user.userId);

    if (newlyNotDelivered.length > 0) {
      this.events.emit('grades.continuous.not-delivered', {
        itemId,
        enrollmentIds: newlyNotDelivered,
        subjectName: item.teacherAssignment.subject.name,
        title: item.title,
      });
    }
    return results;
  }

  // ==========================================
  // CÁLCULO DE LA PLANILLA
  // ==========================================
  async calculateDimensionAverages(teacherAssignmentId: string, trimesterId: string) {
    const assignment = await this.prisma.teacherAssignment.findUnique({
      where: { id: teacherAssignmentId },
      include: {
        classroom: {
          include: { enrollments: { where: { status: { in: [...ACTIVE_ENROLLMENT] } } } },
        },
      },
    });
    if (!assignment) {
      throw new NotFoundException('Asignación no encontrada.');
    }

    const items = await this.prisma.continuousAssessmentItem.findMany({
      where: { teacherAssignmentId, trimesterId },
      include: { scores: true },
    });

    const result: Record<
      string,
      { scoreSer: number | null; scoreSaber: number | null; scoreHacer: number | null; scoreAuto: number | null }
    > = {};
    for (const e of assignment.classroom.enrollments) {
      result[e.id] = {
        scoreSer: dimensionScore(items, e.id, AssessmentDimension.SER),
        scoreSaber: dimensionScore(items, e.id, AssessmentDimension.SABER),
        scoreHacer: dimensionScore(items, e.id, AssessmentDimension.HACER),
        scoreAuto: dimensionScore(items, e.id, AssessmentDimension.AUTOEVALUACION),
      };
    }
    return result;
  }

  /**
   * En modo cuaderno la planilla trimestral es un reflejo del cuaderno: se
   * reescriben las dimensiones de cada estudiante y se conserva el reforzamiento
   * y el estado de publicación. Las notas LOCKED no se tocan.
   */
  async recalculateTrimesterGrades(teacherAssignmentId: string, trimesterId: string, userId: string) {
    if ((await this.gradingModeOf(trimesterId)) !== GradingMode.PEDAGOGICAL_NOTEBOOK) return { count: 0 };

    const averages = await this.calculateDimensionAverages(teacherAssignmentId, trimesterId);
    const existing = await this.prisma.grade.findMany({ where: { teacherAssignmentId, trimesterId } });
    const byEnrollment = new Map(existing.map((g) => [g.enrollmentId, g]));

    let count = 0;
    await this.prisma.$transaction(async (tx) => {
      for (const [enrollmentId, d] of Object.entries(averages)) {
        const current = byEnrollment.get(enrollmentId);
        if (current?.status === 'LOCKED') continue;
        const dims = [d.scoreSer, d.scoreSaber, d.scoreHacer, d.scoreAuto];
        // Sin actividades evaluadas y sin nota previa: nada que escribir.
        if (!current && dims.every((x) => x === null)) continue;

        const totals = trimesterTotals(dims, current?.recoveryScore ?? null);
        const data = {
          scoreSer: d.scoreSer,
          scoreSaber: d.scoreSaber,
          scoreHacer: d.scoreHacer,
          scoreAuto: d.scoreAuto,
          totalScore: totals.totalScore,
          finalScore: totals.finalScore,
          recoveryScore: totals.recoveryScore,
          lastModifiedById: userId,
        };
        const unchanged =
          current &&
          current.scoreSer === data.scoreSer &&
          current.scoreSaber === data.scoreSaber &&
          current.scoreHacer === data.scoreHacer &&
          current.scoreAuto === data.scoreAuto &&
          current.finalScore === data.finalScore &&
          current.recoveryScore === data.recoveryScore;
        if (unchanged) continue;

        await tx.grade.upsert({
          where: {
            enrollmentId_teacherAssignmentId_trimesterId: { enrollmentId, teacherAssignmentId, trimesterId },
          },
          update: data,
          create: { enrollmentId, teacherAssignmentId, trimesterId, ...data },
        });
        count++;
      }
    });
    return { count };
  }

  /** Recalculo manual (compatibilidad con clientes que aún llaman a /sync). */
  async syncContinuousToTrimesterGrade(teacherAssignmentId: string, trimesterId: string, user: AuthenticatedUser) {
    const assignment = await this.prisma.teacherAssignment.findUnique({ where: { id: teacherAssignmentId } });
    if (!assignment) throw new NotFoundException('Asignación docente no encontrada.');
    await this.verifyOwnership(assignment, user);
    if ((await this.gradingModeOf(trimesterId)) !== GradingMode.PEDAGOGICAL_NOTEBOOK) {
      throw new BadRequestException(
        'Esta gestión usa la planilla trimestral directa: no hay cuaderno que consolidar.',
      );
    }
    const { count } = await this.recalculateTrimesterGrades(teacherAssignmentId, trimesterId, user.userId);
    return { message: 'La planilla se recalculó desde el cuaderno pedagógico.', count };
  }

  /** Promedios por dimensión de cada estudiante (la planilla ya los refleja en modo cuaderno). */
  async getSummary(teacherAssignmentId: string, trimesterId: string) {
    const [averages, grades] = await Promise.all([
      this.calculateDimensionAverages(teacherAssignmentId, trimesterId),
      this.prisma.grade.findMany({ where: { teacherAssignmentId, trimesterId } }),
    ]);
    const gradeByEnrollment = new Map(grades.map((g) => [g.enrollmentId, g]));

    return Object.fromEntries(
      Object.entries(averages).map(([enrollmentId, dims]) => {
        const g = gradeByEnrollment.get(enrollmentId);
        const pairs: Array<[number | null, number | null | undefined]> = [
          [dims.scoreSer, g?.scoreSer],
          [dims.scoreSaber, g?.scoreSaber],
          [dims.scoreHacer, g?.scoreHacer],
          [dims.scoreAuto, g?.scoreAuto],
        ];
        const evaluated = pairs.filter(([calc]) => calc !== null);
        const isConsolidated =
          !!g && evaluated.length > 0 && evaluated.every(([calc, saved]) => calc === saved);
        return [enrollmentId, { ...dims, isConsolidated }];
      }),
    );
  }

  // ==========================================
  // ESTUDIANTE Y TUTOR
  // ==========================================
  async getMyActivities(user: AuthenticatedUser) {
    const student = await this.prisma.student.findFirst({
      where: { user: { id: user.userId } },
      select: { id: true },
    });
    if (!student) {
      throw new NotFoundException('No se encontró un registro de estudiante vinculado a tu usuario.');
    }
    return this.activitiesForStudent(student.id);
  }

  async getStudentActivitiesForGuardian(studentId: string, user: AuthenticatedUser) {
    const permissions = user.permissions || [];
    const isPowerUser =
      permissions.includes(SystemPermissions.MANAGE_ALL) ||
      permissions.includes(SystemPermissions.READ_ALL_GRADE);
    if (!isPowerUser) {
      const link = await this.prisma.studentGuardian.findFirst({
        where: { studentId, guardian: { user: { id: user.userId } } },
        select: { studentId: true },
      });
      if (!link) {
        throw new ForbiddenException('No tienes vinculación familiar registrada con este estudiante.');
      }
    }
    return this.activitiesForStudent(studentId);
  }

  /** Actividades con entrega del curso del estudiante y su estado (gestión activa). */
  private async activitiesForStudent(studentId: string) {
    const enrollment = await this.prisma.enrollment.findFirst({
      where: {
        studentId,
        academicYear: { status: 'ACTIVE' },
        status: { in: [...ACTIVE_ENROLLMENT] },
      },
      select: { id: true, classroomId: true, academicYear: { select: { gradingMode: true } } },
    });
    if (!enrollment || enrollment.academicYear.gradingMode !== GradingMode.PEDAGOGICAL_NOTEBOOK) {
      return { gradingMode: enrollment?.academicYear.gradingMode ?? null, items: [] };
    }

    const items = await this.prisma.continuousAssessmentItem.findMany({
      where: { kind: ContinuousItemKind.ACTIVITY, teacherAssignment: { classroomId: enrollment.classroomId } },
      include: {
        teacherAssignment: { select: { subject: { select: { name: true } } } },
        trimester: { select: { name: true } },
        scores: { where: { enrollmentId: enrollment.id } },
      },
      orderBy: [{ dueDate: 'desc' }, { activityDate: 'desc' }],
      take: 200,
    });

    return {
      gradingMode: enrollment.academicYear.gradingMode,
      items: items.map((i) => {
        const s = i.scores[0];
        return {
          id: i.id,
          title: i.title,
          description: i.description,
          dimension: i.dimension,
          subjectName: i.teacherAssignment.subject.name,
          trimesterName: i.trimester.name,
          activityDate: i.activityDate,
          dueDate: i.dueDate,
          maxScore: i.maxScore,
          status: s?.status ?? 'PENDING',
          score: s ? (s.status === ContinuousScoreStatus.DELIVERED ? s.score : s.status === ContinuousScoreStatus.NOT_DELIVERED ? 0 : null) : null,
          notes: s?.notes ?? null,
        };
      }),
    };
  }
}

/** Estado pedido para un estudiante; `isExempt` se acepta por compatibilidad. */
function resolveStatus(entry: { status?: ScoreEntryStatus; isExempt?: boolean }): ScoreEntryStatus {
  if (entry.status) return entry.status;
  return entry.isExempt ? ContinuousScoreStatus.EXEMPT : ContinuousScoreStatus.DELIVERED;
}
