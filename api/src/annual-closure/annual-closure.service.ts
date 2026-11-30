import {
  ForbiddenException,
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
  Logger,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PrismaService } from '../prisma/prisma.service';
import { InstitutionConfigService } from '../institutions/institution-config.service';
import { SystemPermissions } from '../auth/constants/permissions.constant';
import type { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { isGuardianOfStudent, isOwnStudent } from '../common/helpers/student-access.helper';
import { CalculateAnnualAveragesDto } from './dto/calculate-annual-averages.dto';
import { RecordDecemberExamDto } from './dto/record-december-exam.dto';
import { GeneratePromotionDictamenDto } from './dto/generate-promotion-dictamen.dto';
import { MigrateEnrollmentsDto } from './dto/migrate-enrollments.dto';
import {
  PromotionStatus,
  EnrollmentStatus,
  EnrollmentType,
  EducationLevel,
  SchoolGrade,
  AcademicStatus,
} from '../../prisma/generated/client';
import { reportYearId } from '../common/account-standing';

/** Nota mínima de aprobación (Ley 070). */
export const PASSING_SCORE = 51;

/**
 * Resultado legal de una materia a partir del promedio anual y, si lo hubo,
 * del examen de recuperación de diciembre. Es la única fuente de la regla:
 * el cálculo de promedios y el registro de diciembre la usan igual, así que
 * recalcular nunca deshace un recuperatorio ya rendido.
 */
export function resolveAnnualOutcome(annualAverage: number | null, decemberScore: number | null) {
  if (annualAverage === null) {
    // Faltan notas de algún trimestre: no hay resultado todavía.
    return { needsDecemberExam: false, finalAnnualScore: null, isApproved: false };
  }
  if (annualAverage >= PASSING_SCORE) {
    return { needsDecemberExam: false, finalAnnualScore: annualAverage, isApproved: true };
  }
  if (decemberScore === null) {
    return { needsDecemberExam: true, finalAnnualScore: annualAverage, isApproved: false };
  }
  const passed = decemberScore >= PASSING_SCORE;
  return {
    needsDecemberExam: true,
    // Aprobado en diciembre: la definitiva es la mínima de aprobación.
    finalAnnualScore: passed ? PASSING_SCORE : Math.max(annualAverage, decemberScore),
    isApproved: passed,
  };
}

export interface DictamenIssuedEvent {
  academicYearId: string;
  results: { enrollmentId: string; status: PromotionStatus }[];
}

@Injectable()
export class AnnualClosureService {
  private readonly logger = new Logger(AnnualClosureService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly events: EventEmitter2,
    private readonly institutionConfig: InstitutionConfigService,
  ) {}

  /** Examen de diciembre: fuera de la norma 2026, solo con instructivo distrital. */
  private async decemberExamEnabled() {
    const inst = await this.institutionConfig.getOrNull();
    return inst?.enableDecemberExam ?? false;
  }

  /**
   * 1. CÁLCULO Y CONSOLIDACIÓN DE PROMEDIOS ANUALES (T1 + T2 + T3) / 3
   */
  async calculateAnnualAverages(
    dto: CalculateAnnualAveragesDto,
    registeredById?: string,
  ) {
    const { academicYearId, classroomId } = dto;

    const academicYear = await this.prisma.academicYear.findUnique({
      where: { id: academicYearId },
      include: {
        trimesters: {
          orderBy: { order: 'asc' },
        },
      },
    });

    if (!academicYear) {
      throw new NotFoundException('Gestión escolar no encontrada.');
    }

    if (!academicYear.trimesters || academicYear.trimesters.length === 0) {
      throw new BadRequestException(
        'La gestión escolar no tiene trimestres configurados.',
      );
    }

    const trimesters = academicYear.trimesters;
    const t1 = trimesters.find((t) => t.order === 1);
    const t2 = trimesters.find((t) => t.order === 2);
    const t3 = trimesters.find((t) => t.order === 3);

    // Filtramos las matrículas inscritas
    const enrollments = await this.prisma.enrollment.findMany({
      where: {
        academicYearId,
        status: EnrollmentStatus.INSCRITO,
        ...(classroomId ? { classroomId } : {}),
      },
      include: {
        classroom: {
          include: {
            subjectAssignments: {
              include: {
                subject: true,
              },
            },
          },
        },
        grades: true,
        annualSubjectSummaries: { select: { subjectId: true, decemberExamScore: true } },
      },
    });

    if (enrollments.length === 0) {
      return {
        message: 'No se encontraron estudiantes inscritos para procesar.',
        processedCount: 0,
      };
    }

    let processedCount = 0;
    const summariesToUpsert: any[] = [];

    for (const enrollment of enrollments) {
      const assignments = enrollment.classroom.subjectAssignments;

      for (const assignment of assignments) {
        const subjectId = assignment.subjectId;

        // Notas registradas en cada trimestre
        const g1 = t1
          ? enrollment.grades.find(
              (g) =>
                g.teacherAssignmentId === assignment.id &&
                g.trimesterId === t1.id,
            )
          : null;
        const g2 = t2
          ? enrollment.grades.find(
              (g) =>
                g.teacherAssignmentId === assignment.id &&
                g.trimesterId === t2.id,
            )
          : null;
        const g3 = t3
          ? enrollment.grades.find(
              (g) =>
                g.teacherAssignmentId === assignment.id &&
                g.trimesterId === t3.id,
            )
          : null;

        const s1 = g1?.finalScore ?? null;
        const s2 = g2?.finalScore ?? null;
        const s3 = g3?.finalScore ?? null;

        // Ley 070: Promedio anual aritmético redondeado (solo con los tres trimestres)
        const annualAverage =
          s1 !== null && s2 !== null && s3 !== null ? Math.round((s1 + s2 + s3) / 3) : null;
        const previousDecember =
          enrollment.annualSubjectSummaries.find((x) => x.subjectId === subjectId)
            ?.decemberExamScore ?? null;
        const { needsDecemberExam, finalAnnualScore, isApproved } = resolveAnnualOutcome(
          annualAverage,
          previousDecember,
        );

        summariesToUpsert.push({
          enrollmentId: enrollment.id,
          subjectId,
          teacherAssignmentId: assignment.id,
          t1FinalScore: s1,
          t2FinalScore: s2,
          t3FinalScore: s3,
          annualAverage,
          needsDecemberExam,
          finalAnnualScore,
          isApproved,
          registeredById: registeredById ?? null,
        });
      }
    }

    // Persistencia transaccional de los promedios calculados
    await this.prisma.$transaction(
      summariesToUpsert.map((item) =>
        this.prisma.annualSubjectSummary.upsert({
          where: {
            enrollmentId_subjectId: {
              enrollmentId: item.enrollmentId,
              subjectId: item.subjectId,
            },
          },
          create: item,
          update: {
            t1FinalScore: item.t1FinalScore,
            t2FinalScore: item.t2FinalScore,
            t3FinalScore: item.t3FinalScore,
            annualAverage: item.annualAverage,
            needsDecemberExam: item.needsDecemberExam,
            finalAnnualScore: item.finalAnnualScore,
            isApproved: item.isApproved,
            registeredById: item.registeredById,
          },
        }),
      ),
    );

    processedCount = summariesToUpsert.length;
    this.logger.log(
      `📊 Promedios anuales calculados para ${enrollments.length} alumnos (${processedCount} notas consolidadas)`,
    );

    return {
      message: 'Promedios anuales calculados y consolidados exitosamente.',
      studentsCount: enrollments.length,
      summariesCount: processedCount,
    };
  }

  /**
   * 2. REGISTRO DE EXAMEN EXTRAORDINARIO DE RECUPERACIÓN (DICIEMBRE)
   */
  async recordDecemberExam(dto: RecordDecemberExamDto, registeredById?: string) {
    const { enrollmentId, subjectId, decemberScore, notes } = dto;

    if (!(await this.decemberExamEnabled())) {
      throw new BadRequestException(
        'El examen de diciembre está desactivado: la RM 0001/2026 y el Reglamento no lo contemplan. ' +
          'Actívelo en los ajustes del cierre solo si un instructivo distrital lo autoriza.',
      );
    }

    const summary = await this.prisma.annualSubjectSummary.findUnique({
      where: {
        enrollmentId_subjectId: {
          enrollmentId,
          subjectId,
        },
      },
      include: {
        subject: true,
        enrollment: {
          include: {
            student: true,
          },
        },
      },
    });

    if (!summary) {
      throw new NotFoundException(
        'No se encontró el registro anual consolidado de esta asignatura para el estudiante.',
      );
    }

    if (summary.annualAverage === null) {
      throw new BadRequestException(
        `${summary.subject.name}: faltan notas de algún trimestre. Complete la planilla y recalcule los promedios antes del recuperatorio.`,
      );
    }
    if (summary.annualAverage >= PASSING_SCORE) {
      throw new BadRequestException(
        `${summary.subject.name} ya está aprobada con ${summary.annualAverage} puntos; no corresponde examen de recuperación.`,
      );
    }

    const { finalAnnualScore, isApproved } = resolveAnnualOutcome(
      summary.annualAverage,
      decemberScore,
    );

    const updated = await this.prisma.annualSubjectSummary.update({
      where: { id: summary.id },
      data: {
        decemberExamScore: decemberScore,
        needsDecemberExam: true,
        finalAnnualScore,
        isApproved,
        registeredById: registeredById ?? summary.registeredById,
        notes: notes ?? summary.notes,
      },
    });

    const sName = `${summary.enrollment.student.names} ${summary.enrollment.student.lastNamePaterno ?? ''}`.trim();
    this.logger.log(
      `📝 Examen extraordinario de diciembre registrado: Estudiante ${sName} en ${summary.subject.name}: Nota ${decemberScore} => Definitiva ${finalAnnualScore}`,
    );

    return updated;
  }

  /**
   * 3. DICTAMEN DE PROMOCIÓN Y RETENCIÓN ANUAL
   */
  async generatePromotionDictamen(dto: GeneratePromotionDictamenDto) {
    const { academicYearId, classroomId } = dto;

    const enrollments = await this.prisma.enrollment.findMany({
      where: {
        academicYearId,
        status: EnrollmentStatus.INSCRITO,
        ...(classroomId ? { classroomId } : {}),
      },
      include: {
        classroom: {
          include: {
            subjectAssignments: { include: { subject: { select: { id: true, name: true } } } },
          },
        },
        annualSubjectSummaries: { include: { subject: { select: { name: true } } } },
        student: true,
      },
    });

    if (enrollments.length === 0) {
      throw new NotFoundException(
        'No se encontraron inscripciones activas para dictaminar.',
      );
    }

    // Antes de dictaminar, cada materia debe tener resultado definitivo: un
    // estudiante no puede quedar retenido por una nota que falta o por un
    // recuperatorio que todavía no rindió.
    const incomplete: string[] = [];
    const pendingDecember: string[] = [];
    for (const en of enrollments) {
      const name = `${en.student.names} ${en.student.lastNamePaterno ?? ''}`.trim();
      const bySubject = new Map(en.annualSubjectSummaries.map((x) => [x.subjectId, x]));
      for (const a of en.classroom.subjectAssignments) {
        const sm = bySubject.get(a.subjectId);
        if (!sm || sm.annualAverage === null) {
          incomplete.push(`${name} (${a.subject.name})`);
        } else if (sm.needsDecemberExam && sm.decemberExamScore === null) {
          pendingDecember.push(`${name} (${a.subject.name})`);
        }
      }
    }
    const sample = (list: string[]) =>
      list.slice(0, 5).join(', ') + (list.length > 5 ? ` y ${list.length - 5} más` : '');
    if (incomplete.length > 0) {
      throw new ConflictException(
        `No se puede emitir el dictamen: ${incomplete.length} materia(s) sin promedio anual por notas de trimestre faltantes. ` +
          `Complete las planillas y vuelva a calcular los promedios. Ej.: ${sample(incomplete)}.`,
      );
    }
    if (pendingDecember.length > 0 && (await this.decemberExamEnabled())) {
      throw new ConflictException(
        `No se puede emitir el dictamen: ${pendingDecember.length} recuperatorio(s) de diciembre sin nota. ` +
          `Registre la nota (0 si no se presentó). Ej.: ${sample(pendingDecember)}.`,
      );
    }

    let promotedCount = 0;
    let retainedCount = 0;
    let graduatedCount = 0;
    const changed: DictamenIssuedEvent['results'] = [];

    const updates = enrollments.map((en) => {
      const requiredSubjectsCount = en.classroom.subjectAssignments.length;
      const summaries = en.annualSubjectSummaries;

      // Todas las materias tienen resultado (validado arriba): ¿alguna reprobada?
      const failed = summaries.filter((s) => !s.isApproved);
      const hasFailedSubjects = failed.length > 0 || summaries.length < requiredSubjectsCount;

      let status: PromotionStatus = PromotionStatus.PROMOVIDO;
      let notes = 'Promovido satisfactoriamente al grado superior.';

      if (
        en.classroom.level === EducationLevel.SECUNDARIA &&
        en.classroom.grade === SchoolGrade.SEXTO &&
        !hasFailedSubjects
      ) {
        status = PromotionStatus.EGRESADO;
        notes = 'Bachiller en Humanidades egresado satisfactoriamente.';
        graduatedCount++;
      } else if (!hasFailedSubjects) {
        status = PromotionStatus.PROMOVIDO;
        promotedCount++;
      } else {
        status = PromotionStatus.RETENIDO;
        notes = `Retenido por ${failed.length} asignatura(s) reprobada(s): ${failed
          .map((s) => s.subject.name)
          .join(', ')}.`;
        retainedCount++;
      }

      if (en.promotionStatus !== status) changed.push({ enrollmentId: en.id, status });

      return this.prisma.enrollment.update({
        where: { id: en.id },
        data: {
          promotionStatus: status,
          promotionDate: new Date(),
          promotionNotes: notes,
        },
      });
    });

    await this.prisma.$transaction(updates);

    // Aviso a estudiantes y tutores (solo si su resultado es nuevo o cambió).
    if (changed.length > 0) {
      this.events.emit('annual-closure.dictamen.issued', {
        academicYearId,
        results: changed,
      } satisfies DictamenIssuedEvent);
    }

    this.logger.log(
      `🎓 Dictamen de promoción generado: ${promotedCount} promovidos, ${retainedCount} retenidos, ${graduatedCount} egresados.`,
    );

    return {
      message: 'Dictamen de promoción anual generado exitosamente.',
      totalEvaluated: enrollments.length,
      promotedCount,
      retainedCount,
      graduatedCount,
    };
  }

  /**
   * 4. MOTOR DE MIGRACIÓN AUTOMÁTICA DE MATRÍCULAS A LA SIGUIENTE GESTIÓN
   */
  async migrateEnrollmentsToNextYear(
    dto: MigrateEnrollmentsDto,
    userId?: string,
  ) {
    const {
      sourceAcademicYearId,
      targetAcademicYearId,
      targetStatus = EnrollmentStatus.INSCRITO,
      defaultSectionFallback = 'A',
    } = dto;

    if (sourceAcademicYearId === targetAcademicYearId) {
      throw new BadRequestException(
        'La gestión escolar de origen y destino no pueden ser la misma.',
      );
    }

    const [sourceYear, targetYear] = await Promise.all([
      this.prisma.academicYear.findUnique({
        where: { id: sourceAcademicYearId },
      }),
      this.prisma.academicYear.findUnique({
        where: { id: targetAcademicYearId },
        include: {
          classrooms: true,
        },
      }),
    ]);

    if (!sourceYear) {
      throw new NotFoundException('Gestión escolar de origen no encontrada.');
    }
    if (!targetYear) {
      throw new NotFoundException('Gestión escolar de destino no encontrada.');
    }

    if (targetYear.status === AcademicStatus.CLOSED) {
      throw new ConflictException(
        'La gestión destino se encuentra cerrada (CLOSED).',
      );
    }

    if (!targetYear.classrooms || targetYear.classrooms.length === 0) {
      throw new BadRequestException(
        `La gestión destino ${targetYear.year} no tiene aulas ni cursos creados. Clone o configure primero los cursos en la gestión destino.`,
      );
    }

    // Buscamos a los estudiantes con dictamen emitido en la gestión origen
    const sourceEnrollments = await this.prisma.enrollment.findMany({
      where: {
        academicYearId: sourceAcademicYearId,
        status: EnrollmentStatus.INSCRITO,
        promotionStatus: {
          in: [
            PromotionStatus.PROMOVIDO,
            PromotionStatus.RETENIDO,
            PromotionStatus.EGRESADO,
          ],
        },
      },
      include: {
        classroom: true,
        student: true,
      },
    });

    if (sourceEnrollments.length === 0) {
      throw new BadRequestException(
        'No se encontraron estudiantes con dictamen de promoción generado en la gestión origen. Ejecute primero el dictamen de promoción.',
      );
    }

    // Matrículas ya existentes en la gestión destino para evitar colisiones
    const existingTargetEnrollments = await this.prisma.enrollment.findMany({
      where: { academicYearId: targetAcademicYearId },
      select: { studentId: true, classroomId: true },
    });
    const enrolledStudentIdsInTarget = new Set(
      existingTargetEnrollments.map((e) => e.studentId),
    );

    let promotedMigrated = 0;
    let retainedMigrated = 0;
    let graduatedSkipped = 0;
    const warnings: string[] = [];

    const operations: any[] = [];

    for (const sourceEnrollment of sourceEnrollments) {
      const student = sourceEnrollment.student;
      const currentClassroom = sourceEnrollment.classroom;
      const status = sourceEnrollment.promotionStatus;

      // Si es bachiller egresado, no se matricula en nuevo grado
      if (status === PromotionStatus.EGRESADO) {
        graduatedSkipped++;
        continue;
      }

      // Si ya está matriculado en la gestión destino, se omite
      if (enrolledStudentIdsInTarget.has(student.id)) {
        continue;
      }

      let targetLevel: EducationLevel = currentClassroom.level;
      let targetGrade: SchoolGrade = currentClassroom.grade;

      if (status === PromotionStatus.PROMOVIDO) {
        // Cálculo del grado superior
        const next = this.getNextGrade(
          currentClassroom.level,
          currentClassroom.grade,
        );
        if (!next) {
          warnings.push(
            `El estudiante ${student.names} ${student.lastNamePaterno ?? ''} culminó el ciclo y no tiene grado superior subsiguiente.`,
          );
          continue;
        }
        targetLevel = next.level;
        targetGrade = next.grade;
      } else if (status === PromotionStatus.RETENIDO) {
        // Alumnos retenidos repiten el mismo nivel y grado
        targetLevel = currentClassroom.level;
        targetGrade = currentClassroom.grade;
      }

      // Buscamos aula homóloga en la gestión destino
      let targetClassroom = targetYear.classrooms.find(
        (c) =>
          c.level === targetLevel &&
          c.grade === targetGrade &&
          c.section === currentClassroom.section,
      );

      // Si no existe con ese paralelo, intentamos con el paralelo de fallback (ej. "A")
      if (!targetClassroom) {
        targetClassroom = targetYear.classrooms.find(
          (c) =>
            c.level === targetLevel &&
            c.grade === targetGrade &&
            c.section === defaultSectionFallback,
        );
      }

      // Si aún no se encuentra, tomamos el primer aula que coincida con nivel y grado
      if (!targetClassroom) {
        targetClassroom = targetYear.classrooms.find(
          (c) => c.level === targetLevel && c.grade === targetGrade,
        );
      }

      if (!targetClassroom) {
        warnings.push(
          `No existe aula configurada en la gestión ${targetYear.year} para el nivel ${targetLevel} grado ${targetGrade} (Estudiante: ${student.names} ${student.lastNamePaterno ?? ''}).`,
        );
        continue;
      }

      // Preparamos creación en la gestión destino
      operations.push(
        this.prisma.enrollment.create({
          data: {
            studentId: student.id,
            classroomId: targetClassroom.id,
            academicYearId: targetAcademicYearId,
            enrollmentType: EnrollmentType.ANTIGUO,
            status: targetStatus,
          },
        }),
      );

      // Vinculamos en la matrícula origen el aula a la que fue promovido
      operations.push(
        this.prisma.enrollment.update({
          where: { id: sourceEnrollment.id },
          data: {
            promotedClassroomId: targetClassroom.id,
          },
        }),
      );

      if (status === PromotionStatus.PROMOVIDO) {
        promotedMigrated++;
      } else {
        retainedMigrated++;
      }

      // Marcamos en memoria para no duplicar en caso de listas con anomalías
      enrolledStudentIdsInTarget.add(student.id);
    }

    if (operations.length > 0) {
      await this.prisma.$transaction(operations);
    }

    this.logger.log(
      `🚀 Migración de matrículas completada: ${promotedMigrated} promovidos, ${retainedMigrated} retenidos, ${graduatedSkipped} bachilleres egresados.`,
    );

    return {
      message: `Migración de matrículas a la gestión ${targetYear.year} realizada exitosamente.`,
      promotedMigrated,
      retainedMigrated,
      graduatedSkipped,
      totalMigrated: promotedMigrated + retainedMigrated,
      warnings,
    };
  }

  /**
   * Mapeo de progresión de grado y nivel escolar en Bolivia
   */
  private getNextGrade(
    level: EducationLevel,
    grade: SchoolGrade,
  ): { level: EducationLevel; grade: SchoolGrade } | null {
    if (level === EducationLevel.PRIMARIA) {
      switch (grade) {
        case SchoolGrade.PRIMERO:
          return { level: EducationLevel.PRIMARIA, grade: SchoolGrade.SEGUNDO };
        case SchoolGrade.SEGUNDO:
          return { level: EducationLevel.PRIMARIA, grade: SchoolGrade.TERCERO };
        case SchoolGrade.TERCERO:
          return { level: EducationLevel.PRIMARIA, grade: SchoolGrade.CUARTO };
        case SchoolGrade.CUARTO:
          return { level: EducationLevel.PRIMARIA, grade: SchoolGrade.QUINTO };
        case SchoolGrade.QUINTO:
          return { level: EducationLevel.PRIMARIA, grade: SchoolGrade.SEXTO };
        case SchoolGrade.SEXTO:
          // 6to de Primaria pasa a 1ro de Secundaria
          return {
            level: EducationLevel.SECUNDARIA,
            grade: SchoolGrade.PRIMERO,
          };
        default:
          return null;
      }
    } else if (level === EducationLevel.SECUNDARIA) {
      switch (grade) {
        case SchoolGrade.PRIMERO:
          return {
            level: EducationLevel.SECUNDARIA,
            grade: SchoolGrade.SEGUNDO,
          };
        case SchoolGrade.SEGUNDO:
          return {
            level: EducationLevel.SECUNDARIA,
            grade: SchoolGrade.TERCERO,
          };
        case SchoolGrade.TERCERO:
          return { level: EducationLevel.SECUNDARIA, grade: SchoolGrade.CUARTO };
        case SchoolGrade.CUARTO:
          return { level: EducationLevel.SECUNDARIA, grade: SchoolGrade.QUINTO };
        case SchoolGrade.QUINTO:
          return { level: EducationLevel.SECUNDARIA, grade: SchoolGrade.SEXTO };
        case SchoolGrade.SEXTO:
          // 6to de Secundaria concluye el colegio (Egresado)
          return null;
        default:
          return null;
      }
    }
    return null;
  }

  /**
   * 5. SÁBANA ANUAL DE CALIFICACIONES POR AULA
   */
  async getAnnualSheetByClassroom(classroomId: string) {
    const classroom = await this.prisma.classroom.findUnique({
      where: { id: classroomId },
      include: {
        academicYear: {
          include: {
            trimesters: { orderBy: { order: 'asc' } },
          },
        },
        subjectAssignments: {
          include: {
            subject: true,
            teacher: true,
          },
        },
      },
    });

    if (!classroom) {
      throw new NotFoundException('Curso no encontrado.');
    }

    const enrollments = await this.prisma.enrollment.findMany({
      where: {
        classroomId,
        status: EnrollmentStatus.INSCRITO,
      },
      include: {
        student: true,
        annualSubjectSummaries: {
          include: {
            subject: true,
          },
        },
      },
      orderBy: [
        { student: { lastNamePaterno: 'asc' } },
        { student: { lastNameMaterno: 'asc' } },
        { student: { names: 'asc' } },
      ],
    });

    return {
      classroom: {
        id: classroom.id,
        level: classroom.level,
        grade: classroom.grade,
        section: classroom.section,
        academicYear: classroom.academicYear.year,
      },
      trimesters: classroom.academicYear.trimesters.map((t) => ({
        id: t.id,
        order: t.order,
        name: t.name,
        isOpen: t.isOpen,
      })),
      subjects: classroom.subjectAssignments.map((a) => ({
        id: a.subject.id,
        name: a.subject.name,
        code: a.subject.code,
        teacher: a.teacher.fullName,
      })),
      students: enrollments.map((en) => {
        return {
          enrollmentId: en.id,
          studentId: en.student.id,
          rudeCode: en.student.rudeCode,
          fullName: `${en.student.lastNamePaterno ?? ''} ${en.student.lastNameMaterno ?? ''} ${en.student.names}`.trim(),
          promotionStatus: en.promotionStatus,
          promotionNotes: en.promotionNotes,
          gradesBySubject: en.annualSubjectSummaries.map((s) => ({
            subjectId: s.subjectId,
            subjectName: s.subject.name,
            t1: s.t1FinalScore,
            t2: s.t2FinalScore,
            t3: s.t3FinalScore,
            annualAverage: s.annualAverage,
            needsDecemberExam: s.needsDecemberExam,
            decemberScore: s.decemberExamScore,
            finalScore: s.finalAnnualScore,
            isApproved: s.isApproved,
          })),
        };
      }),
    };
  }

  /**
   * Boletín de un estudiante para quien lo pide: el personal con lectura global ve
   * cualquiera; el tutor solo el de sus hijos y el estudiante solo el suyo.
   */
  async getStudentAnnualReportFor(
    user: AuthenticatedUser,
    studentId: string,
    academicYearId?: string,
  ) {
    const perms = user.permissions ?? [];
    const isStaff = [
      SystemPermissions.MANAGE_ALL,
      SystemPermissions.READ_ALL_ANNUAL_CLOSURE,
      SystemPermissions.MANAGE_ALL_ANNUAL_CLOSURE,
    ].some((p) => perms.includes(p));
    if (
      !isStaff &&
      !(await isGuardianOfStudent(this.prisma, user.userId, studentId)) &&
      !(await isOwnStudent(this.prisma, user.userId, studentId))
    ) {
      throw new ForbiddenException('No tienes permiso para ver el boletín de este estudiante.');
    }
    return this.getStudentAnnualReport(studentId, academicYearId);
  }

  /**
   * 6. BOLETÍN ANUAL DE CALIFICACIONES DE UN ESTUDIANTE (App Móvil & Tutor)
   */
  async getStudentAnnualReport(studentId: string, academicYearId?: string) {
    let yearId = academicYearId;

    if (!yearId) {
      // La gestión vigente; para un egresado, la última que cursó.
      const found = await reportYearId(this.prisma, studentId);
      if (!found) {
        throw new NotFoundException('No hay una gestión escolar activa.');
      }
      yearId = found;
    }

    const enrollment = await this.prisma.enrollment.findFirst({
      where: {
        studentId,
        academicYearId: yearId,
      },
      include: {
        classroom: true,
        academicYear: {
          include: {
            trimesters: { orderBy: { order: 'asc' } },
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
        'El estudiante no tiene matrícula en la gestión indicada.',
      );
    }

    const subjects = enrollment.annualSubjectSummaries.map((s) => ({
      subjectId: s.subjectId,
      subjectName: s.subject.name,
      t1: s.t1FinalScore,
      t2: s.t2FinalScore,
      t3: s.t3FinalScore,
      annualAverage: s.annualAverage,
      needsDecemberExam: s.needsDecemberExam,
      decemberScore: s.decemberExamScore,
      finalScore: s.finalAnnualScore,
      isApproved: s.isApproved,
    }));

    const validAverages = subjects
      .map((s) => s.finalScore)
      .filter((s): s is number => s !== null && s !== undefined);

    const overallAverage =
      validAverages.length > 0
        ? Math.round(
            validAverages.reduce((a, b) => a + b, 0) / validAverages.length,
          )
        : null;

    return {
      academicYear: enrollment.academicYear.year,
      classroom: `${enrollment.classroom.grade} ${enrollment.classroom.level} "${enrollment.classroom.section}"`,
      promotionStatus: enrollment.promotionStatus,
      promotionNotes: enrollment.promotionNotes,
      overallAverage,
      subjects,
    };
  }

  /**
   * 7. BOLETÍN ANUAL DEL ESTUDIANTE AUTENTICADO
   */
  async getMyAnnualReport(userId: string) {
    const student = await this.prisma.student.findFirst({
      where: { user: { id: userId } },
    });
    if (!student) {
      throw new NotFoundException(
        'No se encontró un registro de estudiante vinculado a tu usuario.',
      );
    }
    return this.getStudentAnnualReport(student.id);
  }
}
