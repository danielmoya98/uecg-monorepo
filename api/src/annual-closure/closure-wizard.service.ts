import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SystemNotificationsService } from '../system-notifications/system-notifications.service';
import { InstitutionConfigService } from '../institutions/institution-config.service';
import { ClosureRolloverService, closureYearId } from './closure-rollover.service';
import { promotesWithoutRetention } from './annual-closure.service';
import { AcademicYearsService } from '../academic-years/academic-years.service';
import {
  AcademicStatus,
  EnrollmentStatus,
  PromotionStatus,
  SystemNotificationType,
} from '../../prisma/generated/client';

/**
 * Asistente del cierre de gestión: revisa en qué punto está el año, qué falta,
 * quién debe hacerlo, y avisa a los responsables. No cambia notas ni
 * matrículas: las acciones siguen pasando por los servicios de siempre.
 *
 * Orden según la RM 0001/2026 y el Reglamento de Evaluación:
 * notas de los tres trimestres → solicitudes resueltas → cierre del 3.er
 * trimestre → promedios anuales → dictamen → gestión siguiente → paso de curso.
 */

export type StepStatus = 'done' | 'todo' | 'blocked' | 'warning' | 'off' | 'soon';

/** Estudiantes que aparecen en la planilla del docente. */
const GRADED_STATUSES: EnrollmentStatus[] = [EnrollmentStatus.INSCRITO, EnrollmentStatus.OBSERVADO];

export const TRIMESTER_LABEL: Record<string, string> = {
  PRIMER_TRIMESTRE: '1.er trimestre',
  SEGUNDO_TRIMESTRE: '2.º trimestre',
  TERCER_TRIMESTRE: '3.er trimestre',
};

const GRADE_LABEL: Record<string, string> = {
  PRIMERO: '1.º',
  SEGUNDO: '2.º',
  TERCERO: '3.º',
  CUARTO: '4.º',
  QUINTO: '5.º',
  SEXTO: '6.º',
};

export const classroomLabel = (c: { grade: string; section: string; level: string }) =>
  `${GRADE_LABEL[c.grade] ?? c.grade} ${c.section} ${c.level === 'PRIMARIA' ? 'Primaria' : 'Secundaria'}`;

const studentName = (s: { names: string; lastNamePaterno: string | null; lastNameMaterno: string | null }) =>
  [s.lastNamePaterno, s.lastNameMaterno, s.names].filter(Boolean).join(' ');

const CLOSURE_REMINDER = 'closure-grade-reminder';

/** Pasos que deben estar listos para activar la gestión siguiente. */
const REQUIRED_STEPS = [
  'grades', 'requests', 'close-trimester', 'averages', 'december', 'dictamen',
  'next-year', 'continuity', 'projection', 'migration',
];

export interface PendingItem {
  assignmentId: string;
  classroom: string;
  subject: string;
  trimesterId: string;
  trimester: string;
  /** Trimestre cerrado: el docente solo puede cargar con una prórroga de Dirección. */
  trimesterClosed: boolean;
  /** Estudiantes sin nota publicada en esa materia y trimestre. */
  missing: number;
  /** De esos, cuántos tienen un borrador sin publicar. */
  drafts: number;
  /** Estudiantes que se inscribieron después de terminado el trimestre. */
  lateEnrollments: number;
}

@Injectable()
export class ClosureWizardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: SystemNotificationsService,
    private readonly institutionConfig: InstitutionConfigService,
    private readonly rollover: ClosureRolloverService,
    private readonly academicYears: AcademicYearsService,
  ) {}

  private async resolveYear(academicYearId?: string) {
    const id = await closureYearId(this.prisma, academicYearId);
    const year = id
      ? await this.prisma.academicYear.findUnique({
          where: { id },
          include: { trimesters: { orderBy: { order: 'asc' } } },
        })
      : null;
    if (!year) throw new NotFoundException('No hay una gestión escolar activa para cerrar.');
    return year;
  }

  // ===========================================================
  // AJUSTES
  // ===========================================================

  async getSettings() {
    const inst = await this.institutionConfig.get();
    return { enableDecemberExam: inst.enableDecemberExam };
  }

  async updateSettings(data: { enableDecemberExam?: boolean }) {
    const inst = await this.institutionConfig.get();
    await this.prisma.institution.update({
      where: { id: inst.id },
      data: { ...(data.enableDecemberExam !== undefined && { enableDecemberExam: data.enableDecemberExam }) },
    });
    this.institutionConfig.invalidate();
    return this.getSettings();
  }

  // ===========================================================
  // NOTAS PENDIENTES POR DOCENTE
  // ===========================================================

  /**
   * Para cada materia de cada curso y cada trimestre, cuántos estudiantes no
   * tienen nota publicada. Un borrador cuenta como faltante: el padre no lo
   * ve y el cierre no lo toma.
   */
  private async pendingGrades(year: Awaited<ReturnType<ClosureWizardService['resolveYear']>>) {
    const [assignments, enrollments, grades] = await Promise.all([
      this.prisma.teacherAssignment.findMany({
        where: { classroom: { academicYearId: year.id } },
        select: {
          id: true,
          classroomId: true,
          teacherId: true,
          teacher: { select: { fullName: true } },
          subject: { select: { name: true } },
          classroom: { select: { grade: true, section: true, level: true } },
        },
      }),
      this.prisma.enrollment.findMany({
        where: { academicYearId: year.id, status: { in: GRADED_STATUSES } },
        select: {
          id: true,
          classroomId: true,
          date: true,
          classroom: { select: { grade: true, section: true, level: true } },
        },
      }),
      this.prisma.grade.findMany({
        where: { trimester: { academicYearId: year.id } },
        select: { enrollmentId: true, teacherAssignmentId: true, trimesterId: true, status: true, finalScore: true },
      }),
    ]);

    const byClassroom = new Map<string, { id: string; date: Date }[]>();
    for (const e of enrollments) {
      const list = byClassroom.get(e.classroomId) ?? [];
      list.push(e);
      byClassroom.set(e.classroomId, list);
    }
    const gradeKey = (enrollmentId: string, assignmentId: string, trimesterId: string) =>
      `${enrollmentId}|${assignmentId}|${trimesterId}`;
    const gradeMap = new Map(grades.map((g) => [gradeKey(g.enrollmentId, g.teacherAssignmentId, g.trimesterId), g]));

    const trimesterStats = year.trimesters.map((t) => ({
      id: t.id,
      name: t.name,
      label: TRIMESTER_LABEL[t.name] ?? t.name,
      order: t.order,
      isOpen: t.isOpen,
      startDate: t.startDate,
      endDate: t.endDate,
      expected: 0,
      complete: 0,
      drafts: 0,
    }));

    const teachers = new Map<string, { teacherId: string; name: string; missing: number; items: PendingItem[] }>();

    for (const a of assignments) {
      const students = byClassroom.get(a.classroomId) ?? [];
      for (const t of trimesterStats) {
        let missing = 0;
        let drafts = 0;
        let lateEnrollments = 0;
        for (const s of students) {
          t.expected++;
          const g = gradeMap.get(gradeKey(s.id, a.id, t.id));
          if (g && g.status !== 'DRAFT' && g.finalScore !== null) {
            t.complete++;
            continue;
          }
          missing++;
          if (g) drafts++;
          if (s.date > t.endDate) lateEnrollments++;
        }
        t.drafts += drafts;
        if (missing === 0) continue;
        const entry = teachers.get(a.teacherId) ?? {
          teacherId: a.teacherId,
          name: a.teacher.fullName,
          missing: 0,
          items: [],
        };
        entry.missing += missing;
        entry.items.push({
          assignmentId: a.id,
          classroom: classroomLabel(a.classroom),
          subject: a.subject.name,
          trimesterId: t.id,
          trimester: t.label,
          trimesterClosed: !t.isOpen,
          missing,
          drafts,
          lateEnrollments,
        });
        teachers.set(a.teacherId, entry);
      }
    }

    // Un curso con estudiantes y sin ninguna materia asignada no tiene notas que
    // esperar: sin esta marca sus estudiantes saldrían promovidos sin una sola nota.
    const withSubjects = new Set(assignments.map((a) => a.classroomId));
    const classroomsWithoutSubjects = [...byClassroom.entries()]
      .filter(([classroomId]) => !withSubjects.has(classroomId))
      .map(([classroomId, students]) => {
        const c = enrollments.find((e) => e.classroomId === classroomId)?.classroom;
        return { classroomId, classroom: c ? classroomLabel(c) : classroomId, students: students.length };
      });

    return {
      trimesters: trimesterStats.map((t) => ({ ...t, missing: t.expected - t.complete })),
      teachers: [...teachers.values()].sort((x, y) => y.missing - x.missing),
      classroomsWithoutSubjects,
    };
  }

  // ===========================================================
  // DIAGNÓSTICO COMPLETO
  // ===========================================================

  async getStatus(academicYearId?: string) {
    const year = await this.resolveYear(academicYearId);
    const settings = await this.getSettings();
    const now = new Date();

    const [
      grades,
      gradeChangeRequests,
      extensionRequests,
      dataUpdates,
      irregular,
      gradedEnrollments,
      summaries,
      pendingDictamen,
      nextYear,
      lastReminders,
      lastGradeChange,
      lastAverages,
      retained,
    ] = await Promise.all([
      this.pendingGrades(year),
      this.prisma.gradeChangeRequest.count({
        where: { status: 'PENDING', grade: { trimester: { academicYearId: year.id } } },
      }),
      this.prisma.gradeExtensionRequest.count({
        where: { status: 'PENDING', trimester: { academicYearId: year.id } },
      }),
      this.prisma.dataUpdateRequest.count({
        where: { status: 'PENDING', enrollment: { academicYearId: year.id } },
      }),
      this.prisma.enrollment.findMany({
        where: {
          academicYearId: year.id,
          status: { in: [EnrollmentStatus.REVISION_SIE, EnrollmentStatus.OBSERVADO] },
        },
        select: {
          id: true,
          status: true,
          student: { select: { names: true, lastNamePaterno: true, lastNameMaterno: true } },
          classroom: { select: { grade: true, section: true, level: true } },
        },
        orderBy: [{ classroom: { level: 'asc' } }, { classroom: { grade: 'asc' } }],
      }),
      this.prisma.enrollment.findMany({
        where: { academicYearId: year.id, status: EnrollmentStatus.INSCRITO },
        select: {
          id: true,
          promotionStatus: true,
          promotionDate: true,
          classroom: { select: { _count: { select: { subjectAssignments: true } } } },
        },
      }),
      this.prisma.annualSubjectSummary.findMany({
        where: { enrollment: { academicYearId: year.id, status: EnrollmentStatus.INSCRITO } },
        select: {
          annualAverage: true,
          isApproved: true,
          needsDecemberExam: true,
          decemberExamScore: true,
          enrollment: { select: { classroom: { select: { level: true } } } },
        },
      }),
      this.prisma.enrollment.count({
        where: {
          academicYearId: year.id,
          status: EnrollmentStatus.INSCRITO,
          promotionStatus: PromotionStatus.PENDING,
        },
      }),
      this.prisma.academicYear.findUnique({
        where: { year: year.year + 1 },
        select: {
          id: true,
          year: true,
          status: true,
          startDate: true,
          endDate: true,
          continuityConfirmedAt: true,
          _count: { select: { classrooms: true } },
        },
      }),
      this.prisma.notification.findMany({
        where: { metadata: { path: ['kind'], equals: CLOSURE_REMINDER } },
        orderBy: { createdAt: 'desc' },
        take: 1,
        select: { createdAt: true },
      }),
      this.prisma.grade.aggregate({
        where: { trimester: { academicYearId: year.id } },
        _max: { lastModifiedAt: true },
      }),
      this.prisma.annualSubjectSummary.aggregate({
        where: { enrollment: { academicYearId: year.id } },
        _max: { updatedAt: true },
      }),
      this.prisma.enrollment.findMany({
        where: { academicYearId: year.id, status: EnrollmentStatus.INSCRITO, promotionStatus: PromotionStatus.RETENIDO },
        select: {
          id: true,
          promotionNotes: true,
          student: { select: { names: true, lastNamePaterno: true, lastNameMaterno: true } },
          classroomId: true,
          classroom: { select: { grade: true, section: true, level: true } },
        },
        orderBy: [{ classroom: { level: 'asc' } }, { classroom: { grade: 'asc' } }],
      }),
    ]);

    // Promedios o dictamen desactualizados: una nota cambió después (p. ej. una
    // solicitud de cambio aprobada con el trimestre ya cerrado).
    const gradesChangedAt = lastGradeChange._max.lastModifiedAt;
    const averagesAt = lastAverages._max.updatedAt;
    const averagesStale = !!(gradesChangedAt && averagesAt && gradesChangedAt > averagesAt);
    const dictamenDates = gradedEnrollments.map((e) => e.promotionDate).filter((x): x is Date => !!x);
    const dictamenAt = dictamenDates.length ? new Date(Math.min(...dictamenDates.map((x) => x.getTime()))) : null;
    const dictamenStale = !!(dictamenAt && averagesAt && averagesAt > dictamenAt);
    const byOutcome: Record<string, number> = { PROMOVIDO: 0, RETENIDO: 0, EGRESADO: 0 };
    for (const e of gradedEnrollments) if (e.promotionStatus in byOutcome) byOutcome[e.promotionStatus]++;

    const steps: {
      id: string;
      title: string;
      status: StepStatus;
      summary: string;
      who: string;
      blockers?: string[];
    }[] = [];

    // 1. Notas de los tres trimestres
    const missingTotal = grades.trimesters.reduce((n, t) => n + t.missing, 0);
    const pendingTrimesters = grades.trimesters.filter((t) => t.missing > 0);
    const noSubjects = grades.classroomsWithoutSubjects;
    steps.push({
      id: 'grades',
      title: 'Notas de los tres trimestres',
      status: missingTotal === 0 && noSubjects.length === 0 ? 'done' : 'todo',
      who: 'Docentes',
      summary:
        [
          missingTotal === 0
            ? noSubjects.length === 0
              ? 'Todas las materias tienen sus notas publicadas en los tres trimestres.'
              : ''
            : `Faltan ${missingTotal} nota(s) en ${pendingTrimesters.map((t) => t.label).join(', ')}. ` +
              `${grades.teachers.length} docente(s) tienen materias por completar.`,
          noSubjects.length > 0 &&
            `${noSubjects.length} curso(s) con estudiantes no tienen materias asignadas: ` +
              `${noSubjects.map((c) => c.classroom).join(', ')}. Asigna sus materias y docentes en Carga Horaria.`,
        ]
          .filter(Boolean)
          .join(' '),
    });

    // 2. Solicitudes por resolver
    const openRequests = gradeChangeRequests + extensionRequests + dataUpdates;
    steps.push({
      id: 'requests',
      title: 'Solicitudes por resolver',
      status: openRequests === 0 ? 'done' : 'todo',
      who: 'Dirección y Secretaría',
      summary:
        openRequests === 0
          ? 'No hay solicitudes pendientes.'
          : [
              gradeChangeRequests && `${gradeChangeRequests} cambio(s) de nota`,
              extensionRequests && `${extensionRequests} prórroga(s) de docentes`,
              dataUpdates && `${dataUpdates} actualización(es) de datos RUDE`,
            ]
              .filter(Boolean)
              .join(', ') + ' esperan respuesta.',
    });

    // 3. Estudiantes que no entran al cierre
    steps.push({
      id: 'students',
      title: 'Estudiantes por regularizar',
      status: irregular.length === 0 ? 'done' : 'warning',
      who: 'Secretaría',
      summary:
        irregular.length === 0
          ? 'Todos los estudiantes están inscritos y validados en el SIE.'
          : `${irregular.length} estudiante(s) siguen en revisión SIE u observados. Sin confirmar su inscripción no reciben dictamen ni pasan de curso.`,
    });

    // 4. Cerrar el 3.er trimestre
    const last = year.trimesters[year.trimesters.length - 1];
    const lastStats = grades.trimesters.find((t) => t.id === last?.id);
    const anyOpen = year.trimesters.filter((t) => t.isOpen);
    const closeBlockers: string[] = [];
    if (missingTotal > 0) closeBlockers.push('Primero deben estar todas las notas publicadas.');
    if (gradeChangeRequests + extensionRequests > 0)
      closeBlockers.push('Hay cambios de nota o prórrogas sin responder.');
    steps.push({
      id: 'close-trimester',
      title: `Cerrar el ${lastStats?.label ?? 'último trimestre'}`,
      status: anyOpen.length === 0 ? 'done' : closeBlockers.length ? 'blocked' : 'todo',
      who: 'Dirección',
      blockers: anyOpen.length === 0 ? undefined : closeBlockers,
      summary:
        anyOpen.length === 0
          ? 'Todos los trimestres están cerrados: las notas ya no se pueden modificar.'
          : `${anyOpen.map((t) => TRIMESTER_LABEL[t.name] ?? t.name).join(', ')} sigue abierto` +
            (last ? ` (según el calendario termina el ${last.endDate.toISOString().slice(0, 10)}).` : '.'),
    });

    // 5. Promedios anuales
    const expectedSummaries = gradedEnrollments.reduce((n, e) => n + e.classroom._count.subjectAssignments, 0);
    const withAverage = summaries.filter((s) => s.annualAverage !== null).length;
    const failedSubjects = summaries.filter((s) => s.annualAverage !== null && !s.isApproved).length;
    steps.push({
      id: 'averages',
      title: 'Promedios anuales',
      status:
        anyOpen.length > 0
          ? 'blocked'
          : withAverage === expectedSummaries && expectedSummaries > 0 && !averagesStale
            ? 'done'
            : 'todo',
      who: 'Dirección',
      blockers: anyOpen.length > 0 ? ['Se calculan con los tres trimestres cerrados.'] : undefined,
      summary:
        withAverage === 0
          ? `Falta calcular ${expectedSummaries} promedio(s) (promedio de los tres trimestres, art. 58 del Reglamento).`
          : (averagesStale ? 'Hubo cambios de notas después del cálculo: vuelve a calcular. ' : '') +
            `${withAverage} de ${expectedSummaries} promedios calculados; ${failedSubjects} materia(s) con promedio menor a 51.`,
    });

    // 6. Examen de diciembre (solo con instructivo distrital)
    // Primaria no rinde recuperatorio: pasa de grado con refuerzo (RM 0001/2026).
    const pendingDecember = summaries.filter(
      (s) =>
        s.needsDecemberExam &&
        s.decemberExamScore === null &&
        !promotesWithoutRetention(s.enrollment.classroom.level),
    ).length;
    steps.push({
      id: 'december',
      title: 'Examen de diciembre',
      status: !settings.enableDecemberExam ? 'off' : pendingDecember > 0 ? 'todo' : 'done',
      who: 'Docentes y Dirección',
      summary: !settings.enableDecemberExam
        ? 'Desactivado: la norma 2026 no lo contempla. En Secundaria, con una materia reprobada el estudiante queda retenido; en Primaria es promovido con refuerzo.'
        : pendingDecember > 0
          ? `${pendingDecember} examen(es) sin nota.`
          : 'No hay exámenes pendientes.',
    });

    // 7. Dictamen
    steps.push({
      id: 'dictamen',
      title: 'Dictamen de promoción',
      status:
        anyOpen.length > 0 || withAverage < expectedSummaries || expectedSummaries === 0
          ? 'blocked'
          : pendingDictamen === 0 && !dictamenStale && !averagesStale
            ? 'done'
            : 'todo',
      who: 'Dirección',
      blockers:
        anyOpen.length > 0 || withAverage < expectedSummaries ? ['Requiere todos los promedios anuales calculados.'] : undefined,
      summary:
        (dictamenStale || averagesStale ? 'Los promedios cambiaron después del dictamen: vuelve a emitirlo. ' : '') +
        (pendingDictamen === 0 && gradedEnrollments.length > 0
          ? `Todos los estudiantes tienen dictamen: ${byOutcome.PROMOVIDO} promovidos, ${byOutcome.RETENIDO} retenidos, ${byOutcome.EGRESADO} egresados.`
          : `${pendingDictamen} de ${gradedEnrollments.length} estudiante(s) sin dictamen.`),
    });

    // 8. Gestión siguiente
    steps.push({
      id: 'next-year',
      title: `Gestión ${year.year + 1}`,
      status: nextYear ? 'done' : 'todo',
      who: 'Dirección',
      summary: nextYear
        ? `La gestión ${nextYear.year} existe (${nextYear.status === 'PLANNING' ? 'en planificación' : nextYear.status}) con ${nextYear._count.classrooms} curso(s).`
        : `Todavía no existe. Se crea en planificación: no afecta a ${year.year} hasta que se active.`,
    });

    // 9. Quién continúa
    const dictamenDone = steps.find((x) => x.id === 'dictamen')!.status === 'done';
    const r = await this.rollover.summary(year, nextYear, dictamenDone);
    const confirmed = !!year.continuityConfirmedAt;
    steps.push({
      id: 'continuity',
      title: 'Quién continúa',
      status: confirmed ? 'done' : 'todo',
      who: 'Dirección',
      summary:
        (confirmed ? 'Lista confirmada: ' : 'Revisa la lista y confírmala: ') +
        `${r.total - r.leaves} continúan y ${r.leaves} no continúan en ${year.year + 1}. ` +
        (confirmed ? '' : 'La inscripción se renueva sola; marca solo a quienes se van.'),
    });

    // 10. Cursos y paralelos de la gestión siguiente
    const projectionBlockers: string[] = [];
    if (!nextYear) projectionBlockers.push(`Primero crea la gestión ${year.year + 1}.`);
    if (!confirmed) projectionBlockers.push('Primero confirma quién continúa.');
    if (!dictamenDone) projectionBlockers.push('Los cursos se calculan con el dictamen emitido.');
    steps.push({
      id: 'projection',
      title: `Cursos y paralelos ${year.year + 1}`,
      status: projectionBlockers.length ? 'blocked' : r.missingCourses === 0 ? 'done' : 'todo',
      who: 'Dirección',
      blockers: projectionBlockers.length ? projectionBlockers : undefined,
      summary: !nextYear
        ? 'El asistente propone los paralelos según quién pasa y quién repite; Dirección los aprueba.'
        : r.missingCourses === 0
          ? `Todos los cursos de ${year.year + 1} están creados` + (r.emptyCourses ? `; ${r.emptyCourses} esperan inscripciones nuevas.` : '.')
          : `Faltan crear ${r.missingCourses} curso(s) en ${year.year + 1}.` + (r.emptyCourses ? ` ${r.emptyCourses} quedarán vacíos.` : ''),
    });

    // 11. Paso de curso
    const migrationBlocked = projectionBlockers.length > 0 || r.missingCourses > 0;
    const remaining = Math.max(0, r.eligible - r.moved);
    steps.push({
      id: 'migration',
      title: 'Paso de curso',
      status: migrationBlocked ? 'blocked' : remaining === 0 && r.moved > 0 ? 'done' : 'todo',
      who: 'Dirección',
      blockers: migrationBlocked ? ['Primero deben estar creados los cursos de la gestión siguiente.'] : undefined,
      summary:
        r.moved > 0
          ? `${r.moved} estudiante(s) ya están inscritos en ${year.year + 1}` + (remaining ? `; faltan ${remaining}.` : '.')
          : `${r.eligible} estudiante(s) pasarán a ${year.year + 1} (promovidos al grado siguiente, retenidos al mismo).`,
    });

    // 12. Activar la gestión siguiente y cerrar la actual
    const closed = year.status === AcademicStatus.CLOSED && nextYear?.status === AcademicStatus.ACTIVE;
    const pendingSteps = steps.filter((x) => REQUIRED_STEPS.includes(x.id) && x.status !== 'done' && x.status !== 'off');
    const withoutTeachers = nextYear
      ? await this.prisma.classroom.count({ where: { academicYearId: nextYear.id, subjectAssignments: { none: {} } } })
      : 0;
    steps.push({
      id: 'activate',
      title: `Activar ${year.year + 1} y cerrar ${year.year}`,
      who: 'Dirección',
      status: closed ? 'done' : pendingSteps.length ? 'blocked' : 'todo',
      blockers: closed || !pendingSteps.length ? undefined : pendingSteps.map((x) => `Falta: ${x.title}.`),
      summary: closed
        ? `Gestión ${year.year} cerrada. ${year.year + 1} es la gestión vigente.`
        : `Al activar ${year.year + 1}, ${year.year} queda cerrada: solo consulta. ` +
          'Egresados y tutores sin hijos inscritos pasan a solo lectura en la app.' +
          (irregular.length ? ` ${irregular.length} estudiante(s) sin regularizar se quedan en ${year.year}.` : '') +
          (withoutTeachers ? ` ${withoutTeachers} curso(s) de ${year.year + 1} aún no tienen docentes (Carga Horaria).` : ''),
    });

    return {
      academicYear: {
        id: year.id,
        year: year.year,
        status: year.status,
        startDate: year.startDate,
        endDate: year.endDate,
      },
      today: now,
      settings,
      steps,
      grades,
      requests: { gradeChangeRequests, extensionRequests, dataUpdates },
      irregularStudents: irregular.map((e) => ({
        enrollmentId: e.id,
        name: studentName(e.student),
        classroom: classroomLabel(e.classroom),
        status: e.status,
      })),
      nextYear,
      dictamen: {
        ...byOutcome,
        pending: pendingDictamen,
        retained: retained.map((e) => ({
          enrollmentId: e.id,
          name: studentName(e.student),
          classroom: classroomLabel(e.classroom),
          classroomId: e.classroomId,
          reason: e.promotionNotes,
        })),
      },
      lastReminderAt: lastReminders[0]?.createdAt ?? null,
    };
  }

  // ===========================================================
  // AVISO A DOCENTES
  // ===========================================================

  /**
   * Avisa (bandeja + push) a cada docente con notas pendientes, con el
   * detalle de sus materias. Sin `teacherIds`, a todos los que deben notas.
   */
  async remindTeachers(academicYearId: string | undefined, teacherIds?: string[]) {
    const year = await this.resolveYear(academicYearId);
    const { teachers } = await this.pendingGrades(year);
    const targets = teacherIds?.length ? teachers.filter((t) => teacherIds.includes(t.teacherId)) : teachers;
    if (targets.length === 0) {
      throw new BadRequestException('No hay docentes con notas pendientes para avisar.');
    }

    const deadline = year.trimesters.find((t) => t.isOpen)?.endDate ?? year.endDate;
    const fmt = new Intl.DateTimeFormat('es-BO', { day: 'numeric', month: 'long', timeZone: 'UTC' });

    for (const t of targets) {
      const lines = t.items
        .slice(0, 6)
        .map((i) => `${i.subject} ${i.classroom} (${i.trimester}): ${i.missing}`)
        .join('; ');
      const more = t.items.length > 6 ? ` y ${t.items.length - 6} materia(s) más` : '';
      await this.notifications.createNotification(t.teacherId, {
        type: SystemNotificationType.ACTION_REQUIRED,
        title: 'Cierre de gestión: tienes notas pendientes',
        message:
          `Para cerrar la gestión ${year.year} faltan ${t.missing} nota(s) por publicar. ${lines}${more}. ` +
          `Plazo: ${fmt.format(deadline)}. Los borradores no cuentan hasta publicarlos.`,
        link: '/grades',
        metadata: { kind: CLOSURE_REMINDER, academicYearId: year.id, missing: t.missing },
      });
    }

    return { notified: targets.length, teachers: targets.map((t) => ({ teacherId: t.teacherId, name: t.name, missing: t.missing })) };
  }

  // ===========================================================
  // ACTIVAR LA GESTIÓN SIGUIENTE
  // ===========================================================

  /**
   * Último paso: activa la gestión siguiente, lo que cierra la actual (con las
   * validaciones de siempre: trimestres cerrados y sin trámites pendientes).
   */
  async activateNextYear(academicYearId?: string) {
    const status = await this.getStatus(academicYearId);
    const step = status.steps.find((x) => x.id === 'activate')!;
    if (step.status === 'done') throw new BadRequestException('La gestión siguiente ya está activa.');
    if (step.status !== 'todo') throw new BadRequestException(step.blockers?.join(' ') || 'Faltan pasos del cierre.');
    const next = status.nextYear!;
    await this.academicYears.update(next.id, { status: AcademicStatus.ACTIVE });
    return { message: `La gestión ${next.year} está activa y ${status.academicYear.year} quedó cerrada.` };
  }
}
