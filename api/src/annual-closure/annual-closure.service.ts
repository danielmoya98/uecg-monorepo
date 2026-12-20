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
import {
  PromotionStatus,
  EnrollmentStatus,
  EducationLevel,
  SchoolGrade,
} from '../../prisma/generated/client';
import { reportYearId } from '../common/account-standing';
import { classroomLabel } from './closure-wizard.service';
import { assertClosureOpen } from './closure-rollover.service';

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
  /** reinforcement: materias con promedio menor a 51 de un promovido de Primaria. */
  results: { enrollmentId: string; status: PromotionStatus; reinforcement?: string[] }[];
}

/**
 * RM 0001/2026: en Primaria el estudiante no repite. Pasa al grado superior con
 * seguimiento pedagógico en las materias con promedio menor a 51, así que no
 * rinde recuperatorio de diciembre ni puede quedar retenido.
 */
export const promotesWithoutRetention = (level: EducationLevel) =>
  level === EducationLevel.PRIMARIA;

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
    assertClosureOpen(academicYear);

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
        const outcome = resolveAnnualOutcome(annualAverage, previousDecember);
        const { finalAnnualScore, isApproved } = outcome;
        // Primaria no tiene recuperatorio: la materia queda con refuerzo, no pendiente.
        const needsDecemberExam = promotesWithoutRetention(enrollment.classroom.level)
          ? false
          : outcome.needsDecemberExam;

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
            academicYear: { select: { year: true, status: true } },
            classroom: { select: { level: true } },
          },
        },
      },
    });

    if (!summary) {
      throw new NotFoundException(
        'No se encontró el registro anual consolidado de esta asignatura para el estudiante.',
      );
    }
    assertClosureOpen(summary.enrollment.academicYear);

    if (promotesWithoutRetention(summary.enrollment.classroom.level)) {
      throw new BadRequestException(
        'En Primaria no hay examen de diciembre: el estudiante es promovido con seguimiento pedagógico en las materias con promedio menor a 51.',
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

    const year = await this.prisma.academicYear.findUnique({
      where: { id: academicYearId },
      select: { year: true, status: true },
    });
    if (!year) throw new NotFoundException('Gestión escolar no encontrada.');
    assertClosureOpen(year);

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
    const noSubjects = [
      ...new Set(
        enrollments
          .filter((en) => en.classroom.subjectAssignments.length === 0)
          .map((en) => classroomLabel(en.classroom)),
      ),
    ];
    if (noSubjects.length > 0) {
      throw new ConflictException(
        `No se puede emitir el dictamen: ${noSubjects.length} curso(s) con estudiantes no tienen materias asignadas (${noSubjects.join(', ')}). ` +
          'Asigne sus materias y docentes, registre las notas y vuelva a calcular los promedios.',
      );
    }
    const incomplete: string[] = [];
    const pendingDecember: string[] = [];
    for (const en of enrollments) {
      const name = `${en.student.names} ${en.student.lastNamePaterno ?? ''}`.trim();
      const bySubject = new Map(en.annualSubjectSummaries.map((x) => [x.subjectId, x]));
      for (const a of en.classroom.subjectAssignments) {
        const sm = bySubject.get(a.subjectId);
        if (!sm || sm.annualAverage === null) {
          incomplete.push(`${name} (${a.subject.name})`);
        } else if (
          sm.needsDecemberExam &&
          sm.decemberExamScore === null &&
          !promotesWithoutRetention(en.classroom.level)
        ) {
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
      const failedNames = failed.map((s) => s.subject.name);

      let status: PromotionStatus = PromotionStatus.PROMOVIDO;
      let notes = 'Promovido satisfactoriamente al grado superior.';
      let reinforcement: string[] | undefined;

      if (promotesWithoutRetention(en.classroom.level)) {
        // Primaria: siempre promovido; las materias < 51 quedan con refuerzo.
        status = PromotionStatus.PROMOVIDO;
        if (failedNames.length > 0) {
          reinforcement = failedNames;
          notes = `Promovido al grado superior con seguimiento pedagógico. Requiere refuerzo en: ${failedNames.join(', ')}.`;
        }
        promotedCount++;
      } else if (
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
        notes = `Retenido por ${failed.length} asignatura(s) reprobada(s): ${failedNames.join(', ')}.`;
        retainedCount++;
      }

      // En Primaria también avisa si cambian las materias con refuerzo.
      if (en.promotionStatus !== status || (reinforcement && en.promotionNotes !== notes)) {
        changed.push({ enrollmentId: en.id, status, ...(reinforcement ? { reinforcement } : {}) });
      }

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
  async getMyAnnualReport(userId: string, academicYearId?: string) {
    const student = await this.prisma.student.findFirst({
      where: { user: { id: userId } },
    });
    if (!student) {
      throw new NotFoundException(
        'No se encontró un registro de estudiante vinculado a tu usuario.',
      );
    }
    return this.getStudentAnnualReport(student.id, academicYearId);
  }
}
