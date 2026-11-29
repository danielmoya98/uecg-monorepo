import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateContinuousItemDto } from './dto/create-continuous-item.dto';
import { RecordContinuousScoresDto } from './dto/record-continuous-scores.dto';
import { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { SystemPermissions } from '../auth/constants/permissions.constant';
import { AssessmentDimension } from '../../prisma/generated/client';

@Injectable()
export class ContinuousAssessmentService {
  private readonly logger = new Logger(ContinuousAssessmentService.name);

  constructor(private prisma: PrismaService) {}

  // ==========================================
  // HELPER: ABAC - VERIFICAR PROPIEDAD
  // ==========================================
  private verifyOwnership(assignment: any, user: AuthenticatedUser) {
    const permissions = user.permissions || [];
    const isPowerUser =
      permissions.includes(SystemPermissions.MANAGE_ALL) ||
      permissions.includes(SystemPermissions.READ_ALL_GRADE) ||
      permissions.includes(SystemPermissions.UPDATE_ALL_STUDENT);

    if (isPowerUser) return;

    if (assignment.teacherId !== user.userId) {
      throw new ForbiddenException(
        'Privacidad: No tienes permiso para registrar actividades en una materia que no dictas.',
      );
    }
  }

  /**
   * Crea una nueva tarea, examen o práctica evaluativa continua.
   */
  async createItem(dto: CreateContinuousItemDto, user: AuthenticatedUser) {
    const assignment = await this.prisma.teacherAssignment.findUnique({
      where: { id: dto.teacherAssignmentId },
    });
    if (!assignment) {
      throw new NotFoundException('Asignación docente no encontrada.');
    }

    this.verifyOwnership(assignment, user);

    const trimester = await this.prisma.trimester.findUnique({
      where: { id: dto.trimesterId },
    });
    if (!trimester) {
      throw new NotFoundException('Trimestre no encontrado.');
    }

    return this.prisma.continuousAssessmentItem.create({
      data: {
        teacherAssignmentId: dto.teacherAssignmentId,
        trimesterId: dto.trimesterId,
        dimension: dto.dimension,
        title: dto.title,
        description: dto.description,
        maxScore: dto.maxScore || 100,
        activityDate: new Date(dto.activityDate),
      },
    });
  }

  /**
   * Elimina una actividad continua.
   */
  async deleteItem(itemId: string, user: AuthenticatedUser) {
    const item = await this.prisma.continuousAssessmentItem.findUnique({
      where: { id: itemId },
      include: { teacherAssignment: true },
    });
    if (!item) {
      throw new NotFoundException('Actividad no encontrada.');
    }

    this.verifyOwnership(item.teacherAssignment, user);

    return this.prisma.continuousAssessmentItem.delete({
      where: { id: itemId },
    });
  }

  /**
   * Obtiene todas las actividades de evaluación continua de una materia y trimestre,
   * incluyendo los puntajes registrados de los estudiantes.
   */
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
              where: {
                status: { in: ['INSCRITO', 'REVISION_SIE'] },
              },
              include: {
                student: true,
              },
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

    this.verifyOwnership(assignment, user);

    const items = await this.prisma.continuousAssessmentItem.findMany({
      where: {
        teacherAssignmentId,
        trimesterId,
      },
      include: {
        scores: true,
      },
      orderBy: {
        activityDate: 'asc',
      },
    });

    return {
      assignment: {
        id: assignment.id,
        subjectName: assignment.subject.name,
        courseTitle: `${assignment.classroom.grade} ${assignment.classroom.section} (${assignment.classroom.level})`,
      },
      students: assignment.classroom.enrollments.map((e) => ({
        enrollmentId: e.id,
        studentId: e.student.id,
        fullName: `${e.student.lastNamePaterno || ''} ${e.student.lastNameMaterno || ''} ${e.student.names}`.trim(),
        rude: e.student.rudeCode,
      })),
      items,
    };
  }

  /**
   * Registra las calificaciones de una actividad continua para todos los estudiantes.
   */
  async saveScores(
    itemId: string,
    dto: RecordContinuousScoresDto,
    user: AuthenticatedUser,
  ) {
    const item = await this.prisma.continuousAssessmentItem.findUnique({
      where: { id: itemId },
      include: { teacherAssignment: true },
    });
    if (!item) {
      throw new NotFoundException('Actividad no encontrada.');
    }

    this.verifyOwnership(item.teacherAssignment, user);

    return this.prisma.$transaction(async (tx) => {
      const results: any[] = [];
      for (const entry of dto.scores) {
        const isExempt = entry.isExempt === true;
        // Aseguramos que la nota esté dentro del rango 0 a maxScore (un exento guarda 0 y no promedia)
        const clampedScore = isExempt
          ? 0
          : Math.max(0, Math.min(entry.score ?? 0, item.maxScore));

        const saved = await tx.continuousAssessmentScore.upsert({
          where: {
            itemId_enrollmentId: {
              itemId,
              enrollmentId: entry.enrollmentId,
            },
          },
          update: {
            score: clampedScore,
            isExempt,
            notes: entry.notes || null,
          },
          create: {
            itemId,
            enrollmentId: entry.enrollmentId,
            score: clampedScore,
            isExempt,
            notes: entry.notes || null,
          },
        });
        results.push(saved);
      }
      return results;
    });
  }

  /**
   * Calcula los promedios normalizados de las dimensiones según la Ley 070:
   * - SABER: Ponderado a 45 pts
   * - HACER: Ponderado a 40 pts
   * - SER: Ponderado a 10 pts
   * - AUTOEVALUACION: Ponderado a 5 pts
   */
  async calculateDimensionAverages(
    teacherAssignmentId: string,
    trimesterId: string,
  ) {
    const assignment = await this.prisma.teacherAssignment.findUnique({
      where: { id: teacherAssignmentId },
      include: {
        classroom: {
          include: {
            enrollments: {
              where: { status: { in: ['INSCRITO', 'REVISION_SIE'] } },
            },
          },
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

    const enrollments = assignment.classroom.enrollments;
    const averagesByEnrollment: Record<
      string,
      {
        scoreSer: number | null;
        scoreSaber: number | null;
        scoreHacer: number | null;
        scoreAuto: number | null;
      }
    > = {};

    for (const enrollment of enrollments) {
      const eId = enrollment.id;

      const getDimensionAvg = (dimension: AssessmentDimension, scaleMax: number) => {
        const dimItems = items.filter((i) => i.dimension === dimension);
        if (dimItems.length === 0) return null;

        let totalPercentage = 0;
        let count = 0;

        for (const item of dimItems) {
          const scoreRecord = item.scores.find((s) => s.enrollmentId === eId);
          if (scoreRecord && !scoreRecord.isExempt && item.maxScore > 0) {
            totalPercentage += (scoreRecord.score / item.maxScore) * 100;
            count++;
          }
        }

        if (count === 0) return null;

        const avgPercentage = totalPercentage / count;
        // Convertir el porcentaje al puntaje oficial de la dimensión (redondeo al entero más cercano)
        const finalDimScore = Math.round((avgPercentage / 100) * scaleMax);
        return Math.min(finalDimScore, scaleMax);
      };

      averagesByEnrollment[eId] = {
        scoreSer: getDimensionAvg(AssessmentDimension.SER, 10),
        scoreSaber: getDimensionAvg(AssessmentDimension.SABER, 45),
        scoreHacer: getDimensionAvg(AssessmentDimension.HACER, 40),
        scoreAuto: getDimensionAvg(AssessmentDimension.AUTOEVALUACION, 5),
      };
    }

    return averagesByEnrollment;
  }

  /**
   * Sincroniza y consolida los promedios continuos hacia la tabla Grade del trimestre.
   */
  async syncContinuousToTrimesterGrade(
    teacherAssignmentId: string,
    trimesterId: string,
    user: AuthenticatedUser,
  ) {
    const assignment = await this.prisma.teacherAssignment.findUnique({
      where: { id: teacherAssignmentId },
    });
    if (!assignment) {
      throw new NotFoundException('Asignación docente no encontrada.');
    }

    this.verifyOwnership(assignment, user);

    const calculatedAverages = await this.calculateDimensionAverages(
      teacherAssignmentId,
      trimesterId,
    );

    return this.prisma.$transaction(async (tx) => {
      const updatedGrades: any[] = [];

      for (const [enrollmentId, dims] of Object.entries(calculatedAverages)) {
        // Solo actualizamos dimensiones que tengan al menos una actividad evaluada
        const existingGrade = await tx.grade.findUnique({
          where: {
            enrollmentId_teacherAssignmentId_trimesterId: {
              enrollmentId,
              teacherAssignmentId,
              trimesterId,
            },
          },
        });

        const finalSer = dims.scoreSer !== null ? dims.scoreSer : existingGrade?.scoreSer ?? null;
        const finalSaber = dims.scoreSaber !== null ? dims.scoreSaber : existingGrade?.scoreSaber ?? null;
        const finalHacer = dims.scoreHacer !== null ? dims.scoreHacer : existingGrade?.scoreHacer ?? null;
        const finalAuto = dims.scoreAuto !== null ? dims.scoreAuto : existingGrade?.scoreAuto ?? null;

        const totalScore =
          (finalSer || 0) + (finalSaber || 0) + (finalHacer || 0) + (finalAuto || 0);

        let finalScore = totalScore;
        let recoveryScore = existingGrade?.recoveryScore ?? null;

        if (totalScore >= 51) {
          recoveryScore = null;
          finalScore = totalScore;
        } else if (recoveryScore !== null) {
          finalScore = Math.min(recoveryScore, 51);
        }

        const grade = await tx.grade.upsert({
          where: {
            enrollmentId_teacherAssignmentId_trimesterId: {
              enrollmentId,
              teacherAssignmentId,
              trimesterId,
            },
          },
          update: {
            scoreSer: finalSer,
            scoreSaber: finalSaber,
            scoreHacer: finalHacer,
            scoreAuto: finalAuto,
            totalScore: (finalSer !== null || finalSaber !== null || finalHacer !== null || finalAuto !== null) ? totalScore : null,
            recoveryScore,
            finalScore: (finalSer !== null || finalSaber !== null || finalHacer !== null || finalAuto !== null) ? finalScore : null,
            lastModifiedById: user.userId,
          },
          create: {
            enrollmentId,
            teacherAssignmentId,
            trimesterId,
            scoreSer: finalSer,
            scoreSaber: finalSaber,
            scoreHacer: finalHacer,
            scoreAuto: finalAuto,
            totalScore: (finalSer !== null || finalSaber !== null || finalHacer !== null || finalAuto !== null) ? totalScore : null,
            recoveryScore,
            finalScore: (finalSer !== null || finalSaber !== null || finalHacer !== null || finalAuto !== null) ? finalScore : null,
            lastModifiedById: user.userId,
          },
        });

        updatedGrades.push(grade);
      }

      this.logger.log(
        `Consolidadas calificaciones continuas para la asignación ${teacherAssignmentId} en el trimestre ${trimesterId} por ${user.email}`,
      );

      return {
        message: 'Calificaciones continuas consolidadas exitosamente a la libreta trimestral.',
        count: updatedGrades.length,
      };
    });
  }

  /**
   * Resumen para el panel: promedios por dimensión de cada estudiante y si ya
   * están consolidados (iguales) en la libreta trimestral oficial.
   */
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
}
