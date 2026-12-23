import {
  BadRequestException,
  Injectable,
  NotFoundException,
  ForbiddenException,
  ConflictException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UpsertGradeDto } from './dto/upsert-grade.dto';
import { CreateChangeRequestDto } from './dto/create-change-request.dto';
import { ResolveChangeRequestDto } from './dto/resolve-change-request.dto';
import { GradingMode, Prisma } from '../../prisma/generated/client';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { SystemPermissions } from '../auth/constants/permissions.constant';
import { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { GradeExtensionsService } from './grade-extensions.service';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { reportYearId } from '../common/account-standing';
import { assertGradeAccess, GradeAccessMode } from './grade-access';

@Injectable()
export class GradesService {
  private readonly logger = new Logger(GradesService.name);

  constructor(
    private prisma: PrismaService,
    @InjectQueue('notifications-queue') private notificationsQueue: Queue,
    private gradeExtensionsService: GradeExtensionsService,
    private eventEmitter: EventEmitter2,
  ) {}

  // ==========================================
  // 🔥 HELPER: ABAC - VERIFICAR PROPIEDAD DE MATERIA
  // ==========================================
  /** Titular sin suplencia, o el suplente mientras dure; el titular cubierto solo lee. */
  private verifyAssignmentOwnership(
    assignment: { id: string; teacherId: string },
    user: AuthenticatedUser,
    mode: GradeAccessMode = 'write',
  ) {
    return assertGradeAccess(this.prisma, assignment, user, mode);
  }

  // ==========================================
  // 🔥 HELPER: CÁLCULO CENTRALIZADO DE NOTAS LEY 070
  // ==========================================
  /**
   * En modo cuaderno pedagógico las dimensiones se calculan desde las actividades:
   * la planilla solo admite reforzamiento y estado. Se tolera reenviar el mismo valor.
   */
  private guardNotebookDimensions(
    mode: GradingMode,
    entry: Pick<UpsertGradeDto, 'scoreSer' | 'scoreSaber' | 'scoreHacer' | 'scoreAuto'>,
    existing?: { scoreSer: number | null; scoreSaber: number | null; scoreHacer: number | null; scoreAuto: number | null } | null,
  ) {
    if (mode !== GradingMode.PEDAGOGICAL_NOTEBOOK) return;
    const keys = ['scoreSer', 'scoreSaber', 'scoreHacer', 'scoreAuto'] as const;
    const changed = keys.some(
      (k) => entry[k] !== undefined && entry[k] !== (existing?.[k] ?? null),
    );
    if (changed) {
      throw new BadRequestException(
        'Esta gestión usa el cuaderno pedagógico: Ser, Saber, Hacer y Autoevaluación se calculan desde las actividades.',
      );
    }
  }

  private calculateGradeScores(
    scoreSer: number | null,
    scoreSaber: number | null,
    scoreHacer: number | null,
    scoreAuto: number | null,
    recoveryScore: number | null,
  ) {
    if (
      scoreSer === null &&
      scoreSaber === null &&
      scoreHacer === null &&
      scoreAuto === null
    ) {
      return { totalScore: null, finalScore: null, recoveryScore };
    }

    const totalScore =
      (scoreSer || 0) +
      (scoreSaber || 0) +
      (scoreHacer || 0) +
      (scoreAuto || 0);

    let finalScore = totalScore;
    let finalRecovery = recoveryScore;

    if (totalScore >= 51) {
      finalRecovery = null;
      finalScore = totalScore;
    } else if (recoveryScore !== null) {
      finalScore = Math.min(recoveryScore, 51);
    }

    return { totalScore, finalScore, recoveryScore: finalRecovery };
  }

  // ==========================================
  // 🔥 HELPER: DESACOPLAMIENTO SEGURO DE NOTIFICACIONES
  // ==========================================
  private async safeSendGradeAlert(
    enrollmentId: string,
    subjectName: string,
    finalScore: number,
  ) {
    try {
      await this.notificationsQueue.add('grade-alert', {
        enrollmentId,
        subjectName,
        finalScore,
      });
    } catch (error) {
      this.logger.error(
        `Error al encolar alerta de calificación para enrollment ${enrollmentId}: ${error instanceof Error ? error.message : error}`,
      );
    }
  }

  // ==========================================
  // PILAR 3: INSERCIÓN INDIVIDUAL (REFORZAMIENTO Y LEY 070)
  // ==========================================
  async upsertGrade(data: UpsertGradeDto, user: AuthenticatedUser) {
    const trimester = await this.prisma.trimester.findUnique({
      where: { id: data.trimesterId },
      include: { academicYear: { select: { gradingMode: true } } },
    });

    if (!trimester) throw new NotFoundException('Trimestre no encontrado');

    const enrollment = await this.prisma.enrollment.findUnique({
      where: { id: data.enrollmentId },
    });
    if (!enrollment) throw new NotFoundException('Inscripción no encontrada');

    const assignment = await this.prisma.teacherAssignment.findUnique({
      where: { id: data.teacherAssignmentId },
      include: { subject: true },
    });
    if (!assignment)
      throw new NotFoundException('Asignación docente no encontrada');

    // Validación ABAC de propiedad
    await this.verifyAssignmentOwnership(assignment, user);

    if (!trimester.isOpen) {
      const activeExtension =
        await this.gradeExtensionsService.findActiveExtension(
          assignment.teacherId,
          data.trimesterId,
          data.teacherAssignmentId,
        );
      if (!activeExtension) {
        throw new ForbiddenException(
          'El trimestre actual se encuentra cerrado. Comuníquese con Dirección para solicitar una prórroga o corrección.',
        );
      }
      this.logger.log(
        `Calificación individual autorizada bajo prórroga para docente ${assignment.teacherId} en trimestre ${trimester.id}`,
      );
    }

    const existingGrade = await this.prisma.grade.findUnique({
      where: {
        enrollmentId_teacherAssignmentId_trimesterId: {
          enrollmentId: data.enrollmentId,
          teacherAssignmentId: data.teacherAssignmentId,
          trimesterId: data.trimesterId,
        },
      },
    });

    this.guardNotebookDimensions(trimester.academicYear.gradingMode, data, existingGrade);

    const currentSer =
      data.scoreSer !== undefined
        ? data.scoreSer
        : (existingGrade?.scoreSer ?? null);
    const currentSaber =
      data.scoreSaber !== undefined
        ? data.scoreSaber
        : (existingGrade?.scoreSaber ?? null);
    const currentHacer =
      data.scoreHacer !== undefined
        ? data.scoreHacer
        : (existingGrade?.scoreHacer ?? null);
    const currentAuto =
      data.scoreAuto !== undefined
        ? data.scoreAuto
        : (existingGrade?.scoreAuto ?? null);
    const initialRecovery =
      data.recoveryScore !== undefined
        ? data.recoveryScore
        : (existingGrade?.recoveryScore ?? null);

    const {
      totalScore,
      finalScore,
      recoveryScore: currentRecovery,
    } = this.calculateGradeScores(
      currentSer,
      currentSaber,
      currentHacer,
      currentAuto,
      initialRecovery,
    );

    const targetStatus = data.status || existingGrade?.status || 'DRAFT';

    const savedGrade = await this.prisma.$transaction(async (tx) => {
      const grade = await tx.grade.upsert({
        where: {
          enrollmentId_teacherAssignmentId_trimesterId: {
            enrollmentId: data.enrollmentId,
            teacherAssignmentId: data.teacherAssignmentId,
            trimesterId: data.trimesterId,
          },
        },
        update: {
          scoreSer: currentSer,
          scoreSaber: currentSaber,
          scoreHacer: currentHacer,
          scoreAuto: currentAuto,
          totalScore,
          recoveryScore: currentRecovery,
          finalScore,
          status: targetStatus,
          lastModifiedById: user.userId,
        },
        create: {
          enrollmentId: data.enrollmentId,
          teacherAssignmentId: data.teacherAssignmentId,
          trimesterId: data.trimesterId,
          scoreSer: currentSer,
          scoreSaber: currentSaber,
          scoreHacer: currentHacer,
          scoreAuto: currentAuto,
          totalScore,
          recoveryScore: currentRecovery,
          finalScore,
          status: targetStatus,
          lastModifiedById: user.userId,
        },
      });

      await tx.gradeAudit.create({
        data: {
          gradeId: grade.id,
          changedById: user.userId,
          action: existingGrade ? 'UPSERT' : 'CREATE',
          oldScores: existingGrade
            ? {
                scoreSer: existingGrade.scoreSer,
                scoreSaber: existingGrade.scoreSaber,
                scoreHacer: existingGrade.scoreHacer,
                scoreAuto: existingGrade.scoreAuto,
                totalScore: existingGrade.totalScore,
                recoveryScore: existingGrade.recoveryScore,
                finalScore: existingGrade.finalScore,
                status: existingGrade.status,
              }
            : Prisma.DbNull,
          newScores: {
            scoreSer: currentSer,
            scoreSaber: currentSaber,
            scoreHacer: currentHacer,
            scoreAuto: currentAuto,
            totalScore,
            recoveryScore: currentRecovery,
            finalScore,
            status: targetStatus,
          },
          reason: 'Actualización individual de calificación',
        },
      });

      return grade;
    });

    if (
      savedGrade.finalScore !== null &&
      savedGrade.finalScore < 51 &&
      savedGrade.status === 'PUBLISHED'
    ) {
      await this.safeSendGradeAlert(
        data.enrollmentId,
        assignment.subject.name,
        savedGrade.finalScore,
      );
    }

    return savedGrade;
  }

  // ==========================================
  // PILAR 4: INSERCIÓN MASIVA BLINDADA
  // ==========================================
  async updateBulkGrades(
    data: {
      teacherAssignmentId: string;
      trimesterId: string;
      grades: UpsertGradeDto[];
    },
    user: AuthenticatedUser,
  ) {
    const trimester = await this.prisma.trimester.findUnique({
      where: { id: data.trimesterId },
      include: { academicYear: { select: { gradingMode: true } } },
    });

    if (!trimester) throw new NotFoundException('Trimestre no encontrado');

    const assignment = await this.prisma.teacherAssignment.findUnique({
      where: { id: data.teacherAssignmentId },
      include: { subject: true },
    });
    if (!assignment)
      throw new NotFoundException('Asignación docente no encontrada');

    // Validación ABAC de propiedad
    await this.verifyAssignmentOwnership(assignment, user);

    if (!trimester.isOpen) {
      const activeExtension =
        await this.gradeExtensionsService.findActiveExtension(
          assignment.teacherId,
          data.trimesterId,
          data.teacherAssignmentId,
        );
      if (!activeExtension) {
        throw new ForbiddenException(
          'El trimestre actual se encuentra cerrado. Comuníquese con Dirección para solicitar una prórroga o corrección.',
        );
      }
      this.logger.log(
        `Planilla masiva autorizada bajo prórroga para docente ${assignment.teacherId} en trimestre ${trimester.id}`,
      );
    }

    // Validación estricta de pertenencia y estado de los estudiantes
    const validEnrollments = await this.prisma.enrollment.findMany({
      where: {
        classroomId: assignment.classroomId,
        status: { in: ['INSCRITO', 'OBSERVADO', 'REVISION_SIE'] },
        id: { in: data.grades.map((g) => g.enrollmentId) },
      },
      select: { id: true },
    });

    const validEnrollmentIds = new Set(validEnrollments.map((e) => e.id));
    const filteredGrades = data.grades.filter((g) =>
      validEnrollmentIds.has(g.enrollmentId),
    );

    if (filteredGrades.length === 0) {
      return {
        message: 'No se encontraron estudiantes válidos para calificar.',
        updatedCount: 0,
      };
    }

    let updatedCount = 0;
    const failingGradesToNotify: Array<{
      enrollmentId: string;
      finalScore: number;
    }> = [];

    // Transacción masiva con auditoría
    await this.prisma.$transaction(async (tx) => {
      const enrollmentIds = filteredGrades.map((g) => g.enrollmentId);
      const existingGrades = await tx.grade.findMany({
        where: {
          teacherAssignmentId: data.teacherAssignmentId,
          trimesterId: data.trimesterId,
          enrollmentId: { in: enrollmentIds },
        },
      });
      const gradeMap = new Map(existingGrades.map((g) => [g.enrollmentId, g]));

      for (const gradeItem of filteredGrades) {
        const existingGrade = gradeMap.get(gradeItem.enrollmentId);
        this.guardNotebookDimensions(trimester.academicYear.gradingMode, gradeItem, existingGrade);

        const currentSer =
          gradeItem.scoreSer !== undefined
            ? gradeItem.scoreSer
            : (existingGrade?.scoreSer ?? null);
        const currentSaber =
          gradeItem.scoreSaber !== undefined
            ? gradeItem.scoreSaber
            : (existingGrade?.scoreSaber ?? null);
        const currentHacer =
          gradeItem.scoreHacer !== undefined
            ? gradeItem.scoreHacer
            : (existingGrade?.scoreHacer ?? null);
        const currentAuto =
          gradeItem.scoreAuto !== undefined
            ? gradeItem.scoreAuto
            : (existingGrade?.scoreAuto ?? null);
        const initialRecovery =
          gradeItem.recoveryScore !== undefined
            ? gradeItem.recoveryScore
            : (existingGrade?.recoveryScore ?? null);

        const {
          totalScore,
          finalScore,
          recoveryScore: currentRecovery,
        } = this.calculateGradeScores(
          currentSer,
          currentSaber,
          currentHacer,
          currentAuto,
          initialRecovery,
        );

        const targetStatus = gradeItem.status || existingGrade?.status || 'DRAFT';

        const savedGrade = await tx.grade.upsert({
          where: {
            enrollmentId_teacherAssignmentId_trimesterId: {
              enrollmentId: gradeItem.enrollmentId,
              teacherAssignmentId: data.teacherAssignmentId,
              trimesterId: data.trimesterId,
            },
          },
          update: {
            scoreSer: currentSer,
            scoreSaber: currentSaber,
            scoreHacer: currentHacer,
            scoreAuto: currentAuto,
            totalScore,
            recoveryScore: currentRecovery,
            finalScore,
            status: targetStatus,
            lastModifiedById: user.userId,
          },
          create: {
            enrollmentId: gradeItem.enrollmentId,
            teacherAssignmentId: data.teacherAssignmentId,
            trimesterId: data.trimesterId,
            scoreSer: currentSer,
            scoreSaber: currentSaber,
            scoreHacer: currentHacer,
            scoreAuto: currentAuto,
            totalScore,
            recoveryScore: currentRecovery,
            finalScore,
            status: targetStatus,
            lastModifiedById: user.userId,
          },
        });

        await tx.gradeAudit.create({
          data: {
            gradeId: savedGrade.id,
            changedById: user.userId,
            action: 'BULK_UPDATE',
            oldScores: existingGrade
              ? {
                  scoreSer: existingGrade.scoreSer,
                  scoreSaber: existingGrade.scoreSaber,
                  scoreHacer: existingGrade.scoreHacer,
                  scoreAuto: existingGrade.scoreAuto,
                  totalScore: existingGrade.totalScore,
                  recoveryScore: existingGrade.recoveryScore,
                  finalScore: existingGrade.finalScore,
                  status: existingGrade.status,
                }
              : Prisma.DbNull,
            newScores: {
              scoreSer: currentSer,
              scoreSaber: currentSaber,
              scoreHacer: currentHacer,
              scoreAuto: currentAuto,
              totalScore,
              recoveryScore: currentRecovery,
              finalScore,
              status: targetStatus,
            },
            reason: 'Guardado masivo de planilla de calificaciones',
          },
        });

        if (
          savedGrade.finalScore !== null &&
          savedGrade.finalScore < 51 &&
          savedGrade.status === 'PUBLISHED'
        ) {
          failingGradesToNotify.push({
            enrollmentId: gradeItem.enrollmentId,
            finalScore: savedGrade.finalScore,
          });
        }

        updatedCount++;
      }
    });

    // Disparar alertas Push a los padres de alumnos reprobados en background de forma no bloqueante
    if (failingGradesToNotify.length > 0) {
      for (const item of failingGradesToNotify) {
        await this.safeSendGradeAlert(
          item.enrollmentId,
          assignment.subject.name,
          item.finalScore,
        );
      }
    }

    return {
      message: `Se guardaron las calificaciones de ${updatedCount} estudiantes.`,
      updatedCount,
    };
  }

  // OBTENER LA PLANILLA
  async getGradesByAssignment(
    teacherAssignmentId: string,
    trimesterId: string,
    user: AuthenticatedUser,
  ) {
    const assignment = await this.prisma.teacherAssignment.findUnique({
      where: { id: teacherAssignmentId },
      include: { classroom: true, subject: true },
    });

    if (!assignment) throw new NotFoundException('Asignación no encontrada');

    await this.verifyAssignmentOwnership(assignment, user, 'read');

    const otherTrimesters = await this.prisma.trimester.findMany({
      where: { academicYearId: assignment.classroom.academicYearId, id: { not: trimesterId } },
      select: { id: true, order: true },
      orderBy: { order: 'asc' },
    });

    const enrollments = await this.prisma.enrollment.findMany({
      where: {
        classroomId: assignment.classroomId,
        status: { in: ['INSCRITO', 'OBSERVADO'] },
      },
      include: {
        student: {
          select: {
            id: true,
            names: true,
            lastNamePaterno: true,
            lastNameMaterno: true,
            ci: true,
            gender: true,
          },
        },
        grades: {
          where: { teacherAssignmentId },
        },
      },
      orderBy: [
        { student: { lastNamePaterno: 'asc' } },
        { student: { names: 'asc' } },
      ],
    });

    return enrollments.map((e) => ({
      enrollmentId: e.id,
      student: e.student,
      grade: e.grades.find((g) => g.trimesterId === trimesterId) ?? null,
      // Para saber cuánto falta en el año: la nota definitiva de los otros trimestres.
      otherTrimesters: otherTrimesters.map((t) => ({
        order: t.order,
        finalScore: e.grades.find((g) => g.trimesterId === t.id)?.finalScore ?? null,
      })),
    }));
  }

  // ==========================================
  // PILAR 2: CHANGE REQUESTS (DESCONGELAMIENTO)
  // ==========================================

  async createChangeRequest(
    data: CreateChangeRequestDto,
    user: AuthenticatedUser,
    /** Guarda el respaldo solo cuando la solicitud ya es válida. */
    saveDocument?: () => Promise<{ id: string }>,
  ) {
    const grade = await this.prisma.grade.findUnique({
      where: { id: data.gradeId },
      include: {
        teacherAssignment: {
          include: { subject: true, teacher: true, classroom: true },
        },
        enrollment: { include: { student: true } },
      },
    });

    if (!grade)
      throw new NotFoundException('Calificación original no encontrada');

    await this.verifyAssignmentOwnership(grade.teacherAssignment, user);

    // Evitar solicitudes duplicadas pendientes
    const existingPending = await this.prisma.gradeChangeRequest.findFirst({
      where: { gradeId: data.gradeId, status: 'PENDING' },
    });

    if (existingPending) {
      throw new ForbiddenException(
        'Ya existe una solicitud de corrección pendiente para esta calificación.',
      );
    }

    const document = await saveDocument?.();
    const createdRequest = await this.prisma.gradeChangeRequest.create({
      data: {
        gradeId: data.gradeId,
        requestedById: user.userId,
        reason: data.reason,
        proposedSer: data.proposedSer,
        proposedSaber: data.proposedSaber,
        proposedHacer: data.proposedHacer,
        proposedAuto: data.proposedAuto,
        proposedRecovery: data.proposedRecovery,
        status: 'PENDING',
        documentFileId: document?.id,
      },
    });

    // Quien pide puede ser el suplente, no el titular de la materia.
    const requester = await this.prisma.user.findUnique({
      where: { id: user.userId },
      select: { fullName: true },
    });
    this.eventEmitter.emit('grade.change.requested', {
      teacherName: requester?.fullName || grade.teacherAssignment.teacher?.fullName || 'Docente',
      subjectName: grade.teacherAssignment.subject?.name || 'Materia',
      courseName: courseLabel(grade.teacherAssignment.classroom),
      studentName: studentLabel(grade.enrollment?.student),
    });

    return createdRequest;
  }

  /** Respaldo de una solicitud: lo ve quien la pidió y quien ve todas las notas. La familia, no. */
  async changeRequestDocumentId(id: string, user: AuthenticatedUser) {
    const all = [
      SystemPermissions.MANAGE_ALL,
      SystemPermissions.READ_ALL_GRADE,
      SystemPermissions.MANAGE_ALL_GRADE_CHANGE,
    ].some((p) => user.permissions.includes(p));
    const request = await this.prisma.gradeChangeRequest.findFirst({
      where: { id, ...(!all && { requestedById: user.userId }) },
      select: { documentFileId: true },
    });
    return request?.documentFileId;
  }

  /** Solicitudes de cambio de nota del docente: pendientes primero, luego las resueltas más recientes. */
  async getMyChangeRequests(userId: string) {
    const rows = await this.prisma.gradeChangeRequest.findMany({
      where: { requestedById: userId },
      include: {
        grade: {
          select: {
            scoreSer: true,
            scoreSaber: true,
            scoreHacer: true,
            scoreAuto: true,
            enrollment: { select: { student: { select: { names: true, lastNamePaterno: true, lastNameMaterno: true } } } },
            teacherAssignment: {
              select: { subject: { select: { name: true } }, classroom: { select: { grade: true, section: true, level: true } } },
            },
            trimester: { select: { name: true } },
          },
        },
      },
      take: 100,
    });
    // El modelo no guarda fecha de creación: pendientes arriba y resueltas por fecha de resolución.
    rows.sort((a, b) => {
      if (a.status === 'PENDING' && b.status !== 'PENDING') return -1;
      if (b.status === 'PENDING' && a.status !== 'PENDING') return 1;
      return (b.resolvedAt?.getTime() ?? 0) - (a.resolvedAt?.getTime() ?? 0);
    });
    return rows.map((r) => {
      const st = r.grade.enrollment.student;
      const c = r.grade.teacherAssignment.classroom;
      return {
        id: r.id,
        status: r.status,
        reason: r.reason,
        documentFileId: r.documentFileId,
        rejectionReason: r.rejectionReason,
        resolvedAt: r.resolvedAt,
        studentName: `${st.lastNamePaterno || ''} ${st.lastNameMaterno || ''} ${st.names}`.replace(/\s+/g, ' ').trim(),
        subjectName: r.grade.teacherAssignment.subject.name,
        courseLabel: `${c.grade} "${c.section}" ${c.level}`,
        trimesterName: r.grade.trimester.name,
        current: {
          ser: r.grade.scoreSer,
          saber: r.grade.scoreSaber,
          hacer: r.grade.scoreHacer,
          auto: r.grade.scoreAuto,
        },
        proposed: {
          ser: r.proposedSer,
          saber: r.proposedSaber,
          hacer: r.proposedHacer,
          auto: r.proposedAuto,
          recovery: r.proposedRecovery,
        },
      };
    });
  }

  async getPendingRequests() {
    const requests = await this.prisma.gradeChangeRequest.findMany({
      where: { status: 'PENDING' },
      include: {
        grade: {
          include: {
            // Solo lo que muestra la bandeja: nada de la cuenta del docente ni de la ficha del estudiante.
            enrollment: {
              select: {
                id: true,
                student: {
                  select: { id: true, names: true, lastNamePaterno: true, lastNameMaterno: true },
                },
              },
            },
            teacherAssignment: {
              select: {
                id: true,
                subject: { select: { id: true, name: true } },
                teacher: { select: { id: true, fullName: true } },
                classroom: { select: { id: true, grade: true, section: true, level: true } },
              },
            },
            trimester: { select: { id: true, name: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
    // Quien pidió el cambio puede ser un suplente, no el titular de la materia.
    const requesters = await this.prisma.user.findMany({
      where: { id: { in: [...new Set(requests.map((r) => r.requestedById))] } },
      select: { id: true, fullName: true },
    });
    const nameOf = new Map(requesters.map((u) => [u.id, u.fullName]));
    return requests.map((r) => ({
      ...r,
      requestedBy: { id: r.requestedById, fullName: nameOf.get(r.requestedById) ?? null },
      /** Nota final si se aprueba, con las mismas reglas que se aplican al aprobar. */
      projectedFinal: this.calculateGradeScores(
        r.proposedSer ?? r.grade.scoreSer,
        r.proposedSaber ?? r.grade.scoreSaber,
        r.proposedHacer ?? r.grade.scoreHacer,
        r.proposedAuto ?? r.grade.scoreAuto,
        r.proposedRecovery ?? r.grade.recoveryScore,
      ).finalScore,
    }));
  }

  async resolveChangeRequest(
    requestId: string,
    data: ResolveChangeRequestDto,
    user: AuthenticatedUser,
  ) {
    const request = await this.prisma.gradeChangeRequest.findUnique({
      where: { id: requestId },
      include: {
        grade: {
          include: {
            teacherAssignment: { include: { subject: true, classroom: true } },
            enrollment: { include: { student: true } },
          },
        },
      },
    });

    if (!request) throw new NotFoundException('Solicitud no encontrada');
    if (request.status !== 'PENDING')
      throw new ConflictException('Esta solicitud ya fue resuelta.');

    const result = await this.prisma.$transaction(async (tx) => {
      // Se reclama la solicitud dentro de la transacción: si dos personas la
      // resuelven a la vez, solo la primera aplica el cambio de nota.
      const claimed = await tx.gradeChangeRequest.updateMany({
        where: { id: requestId, status: 'PENDING' },
        data: {
          status: data.status,
          approvedById: user.userId,
          resolvedAt: new Date(),
          rejectionReason: data.status === 'REJECTED' ? data.rejectionReason : null,
        },
      });
      if (claimed.count === 0) {
        throw new ConflictException('Esta solicitud ya fue resuelta.');
      }
      const resolvedReq = await tx.gradeChangeRequest.findUniqueOrThrow({
        where: { id: requestId },
      });

      if (data.status === 'APPROVED') {
        const { grade } = request;

        const newSer = request.proposedSer ?? grade.scoreSer;
        const newSaber = request.proposedSaber ?? grade.scoreSaber;
        const newHacer = request.proposedHacer ?? grade.scoreHacer;
        const newAuto = request.proposedAuto ?? grade.scoreAuto;
        const newRecovery =
          request.proposedRecovery !== null &&
          request.proposedRecovery !== undefined
            ? request.proposedRecovery
            : grade.recoveryScore;

        const { totalScore, finalScore, recoveryScore } =
          this.calculateGradeScores(
            newSer,
            newSaber,
            newHacer,
            newAuto,
            newRecovery,
          );

        await tx.grade.update({
          where: { id: grade.id },
          data: {
            scoreSer: newSer,
            scoreSaber: newSaber,
            scoreHacer: newHacer,
            scoreAuto: newAuto,
            totalScore,
            recoveryScore,
            finalScore,
            lastModifiedById: user.userId,
            status: 'PUBLISHED',
          },
        });

        await tx.gradeAudit.create({
          data: {
            gradeId: grade.id,
            changedById: user.userId,
            action: 'CHANGE_REQUEST_APPROVED',
            oldScores: {
              scoreSer: grade.scoreSer,
              scoreSaber: grade.scoreSaber,
              scoreHacer: grade.scoreHacer,
              scoreAuto: grade.scoreAuto,
              totalScore: grade.totalScore,
              recoveryScore: grade.recoveryScore,
              finalScore: grade.finalScore,
              status: grade.status,
            },
            newScores: {
              scoreSer: newSer,
              scoreSaber: newSaber,
              scoreHacer: newHacer,
              scoreAuto: newAuto,
              totalScore,
              recoveryScore,
              finalScore,
              status: 'PUBLISHED',
            },
            reason: `Aprobado por Dirección. Motivo original: ${request.reason}`,
          },
        });

        if (finalScore !== null && finalScore < 51) {
          await this.safeSendGradeAlert(
            grade.enrollmentId,
            grade.teacherAssignment.subject.name,
            finalScore,
          );
        }
      }

      return resolvedReq;
    });

    this.eventEmitter.emit('grade.change.resolved', {
      teacherUserId: request.requestedById,
      status: data.status,
      subjectName: request.grade.teacherAssignment?.subject?.name || 'Materia',
      courseName: courseLabel(request.grade.teacherAssignment?.classroom),
      studentName: studentLabel(request.grade.enrollment?.student),
      reason: data.rejectionReason,
    });

    return result;
  }

  // ==========================================
  // PILAR 5: ENDPOINTS DE CONSULTA PARA ESTUDIANTES Y PADRES (PORTAL / MOBILE)
  // ==========================================

  /**
   * Obtiene el boletín de calificaciones del estudiante autenticado
   */
  async getMyGrades(user: AuthenticatedUser) {
    const student = await this.prisma.student.findFirst({
      where: { user: { id: user.userId } },
    });

    if (!student) {
      throw new NotFoundException(
        'No se encontró un registro de estudiante vinculado a tu usuario.',
      );
    }

    return this.buildStudentGradesReport(student.id);
  }

  /**
   * Obtiene el boletín de calificaciones de un estudiante tutorado por el padre
   */
  async getStudentGradesForGuardian(studentId: string, user: AuthenticatedUser) {
    const permissions = user.permissions || [];
    const isPowerUser =
      permissions.includes(SystemPermissions.MANAGE_ALL) ||
      permissions.includes(SystemPermissions.READ_ALL_GRADE);

    if (!isPowerUser) {
      const guardian = await this.prisma.guardian.findFirst({
        where: { user: { id: user.userId } },
      });

      if (!guardian) {
        throw new ForbiddenException(
          'No tienes perfil de tutor ni permisos administrativos para consultar calificaciones.',
        );
      }

      const relation = await this.prisma.studentGuardian.findUnique({
        where: {
          studentId_guardianId: {
            studentId,
            guardianId: guardian.id,
          },
        },
      });

      if (!relation) {
        throw new ForbiddenException(
          'No tienes vinculación familiar registrada con este estudiante.',
        );
      }
    }

    return this.buildStudentGradesReport(studentId);
  }

  /**
   * Generador estructurado del reporte de calificaciones
   */
  private async buildStudentGradesReport(studentId: string) {
    // La gestión vigente; para un egresado, la última que cursó (solo consulta).
    const yearId = await reportYearId(this.prisma, studentId);
    const activeYear = yearId && await this.prisma.academicYear.findUnique({
      where: { id: yearId },
      include: {
        trimesters: {
          orderBy: { order: 'asc' },
        },
      },
    });

    if (!activeYear) {
      throw new NotFoundException('No hay una gestión escolar activa en curso.');
    }

    const enrollment = await this.prisma.enrollment.findFirst({
      where: {
        studentId,
        academicYearId: activeYear.id,
        status: { in: ['INSCRITO', 'OBSERVADO'] },
      },
      include: {
        student: true,
        classroom: {
          include: {
            subjectAssignments: {
              include: {
                subject: true,
                teacher: { select: { id: true, fullName: true } },
              },
            },
          },
        },
        grades: {
          where: {
            status: { in: ['PUBLISHED', 'LOCKED'] },
          },
          include: {
            trimester: true,
            teacherAssignment: {
              include: { subject: true },
            },
          },
        },
        annualSubjectSummaries: {
          include: {
            subject: true,
          },
        },
      },
    });

    if (!enrollment) {
      throw new NotFoundException(
        'El estudiante no tiene una inscripción activa en la gestión actual.',
      );
    }

    const trimesters = activeYear.trimesters.map((t) => ({
      id: t.id,
      name: t.name,
      order: t.order,
      isOpen: t.isOpen,
    }));

    // Agrupar materias asignadas al curso
    const subjectsMap = new Map<
      string,
      {
        assignmentId: string;
        subjectId: string;
        subjectName: string;
        area: string | null;
        teacherName: string;
        trimesterGrades: Record<
          string,
          {
            scoreSer: number | null;
            scoreSaber: number | null;
            scoreHacer: number | null;
            scoreAuto: number | null;
            totalScore: number | null;
            recoveryScore: number | null;
            finalScore: number | null;
          }
        >;
        annualSummary: {
          t1FinalScore: number | null;
          t2FinalScore: number | null;
          t3FinalScore: number | null;
          annualAverage: number | null;
          needsDecemberExam: boolean;
          decemberExamScore: number | null;
          finalAnnualScore: number | null;
          isApproved: boolean | null;
        } | null;
      }
    >();

    for (const assignment of enrollment.classroom.subjectAssignments) {
      subjectsMap.set(assignment.id, {
        assignmentId: assignment.id,
        subjectId: assignment.subject.id,
        subjectName: assignment.subject.name,
        area: assignment.subject.area,
        teacherName: assignment.teacher.fullName,
        trimesterGrades: {},
        annualSummary: null,
      });
    }

    for (const grade of enrollment.grades) {
      const subjectEntry = subjectsMap.get(grade.teacherAssignmentId);
      if (subjectEntry) {
        subjectEntry.trimesterGrades[grade.trimester.id] = {
          scoreSer: grade.scoreSer,
          scoreSaber: grade.scoreSaber,
          scoreHacer: grade.scoreHacer,
          scoreAuto: grade.scoreAuto,
          totalScore: grade.totalScore,
          recoveryScore: grade.recoveryScore,
          finalScore: grade.finalScore,
        };
      }
    }

    // Incorporar resúmenes anuales por asignatura si existen
    if (enrollment.annualSubjectSummaries) {
      for (const summary of enrollment.annualSubjectSummaries) {
        // Encontrar por subjectId
        for (const entry of subjectsMap.values()) {
          if (entry.subjectId === summary.subjectId) {
            entry.annualSummary = {
              t1FinalScore: summary.t1FinalScore,
              t2FinalScore: summary.t2FinalScore,
              t3FinalScore: summary.t3FinalScore,
              annualAverage: summary.annualAverage,
              needsDecemberExam: summary.needsDecemberExam,
              decemberExamScore: summary.decemberExamScore,
              finalAnnualScore: summary.finalAnnualScore,
              isApproved: summary.isApproved,
            };
            break;
          }
        }
      }
    }

    return {
      academicYear: {
        id: activeYear.id,
        year: activeYear.year,
        name: activeYear.name,
      },
      student: {
        id: enrollment.student.id,
        names: enrollment.student.names,
        lastNamePaterno: enrollment.student.lastNamePaterno,
        lastNameMaterno: enrollment.student.lastNameMaterno,
        rudeCode: enrollment.student.rudeCode,
      },
      classroom: {
        id: enrollment.classroom.id,
        grade: enrollment.classroom.grade,
        section: enrollment.classroom.section,
        level: enrollment.classroom.level,
        shift: enrollment.classroom.shift,
      },
      promotionStatus: enrollment.promotionStatus,
      promotionNotes: enrollment.promotionNotes,
      trimesters,
      subjects: Array.from(subjectsMap.values()),
    };
  }
}

const GRADE_SHORT: Record<string, string> = {
  PRIMERO: '1ro', SEGUNDO: '2do', TERCERO: '3ro', CUARTO: '4to', QUINTO: '5to', SEXTO: '6to',
};

/** "2do A Primaria" para los avisos. */
function courseLabel(c?: { grade: string; section: string; level: string } | null): string | undefined {
  if (!c) return undefined;
  const level = c.level === 'SECUNDARIA' ? 'Secundaria' : 'Primaria';
  return `${GRADE_SHORT[c.grade] ?? c.grade} ${c.section} ${level}`;
}

/** "Pérez Juan" para los avisos. */
function studentLabel(s?: { names: string; lastNamePaterno: string | null; lastNameMaterno: string | null } | null): string | undefined {
  if (!s) return undefined;
  return [s.lastNamePaterno || s.lastNameMaterno, s.names].filter(Boolean).join(' ');
}
