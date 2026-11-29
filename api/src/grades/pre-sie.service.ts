import {
  Injectable,
  NotFoundException,
  Logger,
} from '@nestjs/common';
import { ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SystemPermissions } from '../auth/constants/permissions.constant';
import type { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';

export interface PreSieIssue {
  severity: 'CRITICO' | 'ADVERTENCIA';
  studentName: string;
  studentRude?: string;
  subjectName: string;
  message: string;
}

export interface StudentPreSieRow {
  enrollmentId: string;
  studentId: string;
  rude?: string | null;
  lastNamePaterno: string;
  lastNameMaterno: string;
  names: string;
  fullName: string;
  status: 'CONFORME' | 'ADVERTENCIA' | 'CRITICO';
  subjectsGrades: Record<
    string,
    {
      assignmentId: string;
      subjectName: string;
      scoreSer: number | null;
      scoreSaber: number | null;
      scoreHacer: number | null;
      scoreAuto: number | null;
      totalScore: number | null;
      recoveryScore: number | null;
      finalScore: number | null;
      status: 'CONFORME' | 'ADVERTENCIA' | 'CRITICO';
      notes?: string[];
    }
  >;
}

@Injectable()
export class PreSieService {
  private readonly logger = new Logger(PreSieService.name);

  constructor(private prisma: PrismaService) {}

  /**
   * Genera la matriz espejo Pre-SIE y ejecuta el motor del Semáforo de Consistencia.
   */
  async getPreSieMatrix(
    classroomId: string,
    trimesterId: string,
    user?: AuthenticatedUser,
  ) {
    // Dirección ve todo el curso; el docente solo las materias que dicta.
    const perms = user?.permissions ?? [];
    const canAll =
      !user ||
      perms.includes(SystemPermissions.READ_ALL_GRADE) ||
      perms.includes(SystemPermissions.MANAGE_ALL);
    const classroom = await this.prisma.classroom.findUnique({
      where: { id: classroomId },
      include: {
        academicYear: true,
        subjectAssignments: {
          where: canAll ? undefined : { teacherId: user!.userId },
          include: {
            subject: true,
            teacher: {
              select: {
                id: true,
                fullName: true,
              },
            },
          },
          orderBy: {
            subject: { name: 'asc' },
          },
        },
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
    });

    if (!classroom) {
      throw new NotFoundException('Curso no encontrado.');
    }
    if (!canAll && classroom.subjectAssignments.length === 0) {
      throw new ForbiddenException('No dictas materias en este curso.');
    }

    const trimester = await this.prisma.trimester.findUnique({
      where: { id: trimesterId },
    });
    if (!trimester) {
      throw new NotFoundException('Trimestre no encontrado.');
    }

    // Traer todas las calificaciones asentadas para este curso y trimestre
    const assignmentIds = classroom.subjectAssignments.map((ta) => ta.id);
    const enrollmentIds = classroom.enrollments.map((e) => e.id);

    const grades = await this.prisma.grade.findMany({
      where: {
        trimesterId,
        teacherAssignmentId: { in: assignmentIds },
        enrollmentId: { in: enrollmentIds },
      },
    });

    const gradesMap = new Map<string, any>();
    for (const g of grades) {
      gradesMap.set(`${g.enrollmentId}_${g.teacherAssignmentId}`, g);
    }

    const allIssues: PreSieIssue[] = [];
    const studentsMatrix: StudentPreSieRow[] = [];

    let totalGradesChecked = 0;
    let compliantGradesCount = 0;

    for (const enrollment of classroom.enrollments) {
      const student = enrollment.student;
      const fullName = `${student.lastNamePaterno || ''} ${student.lastNameMaterno || ''} ${student.names}`.trim();

      let studentWorstStatus: 'CONFORME' | 'ADVERTENCIA' | 'CRITICO' = 'CONFORME';
      const subjectsGrades: StudentPreSieRow['subjectsGrades'] = {};

      for (const assignment of classroom.subjectAssignments) {
        totalGradesChecked++;
        const gradeKey = `${enrollment.id}_${assignment.id}`;
        const grade = gradesMap.get(gradeKey);

        const notes: string[] = [];
        let subjectStatus: 'CONFORME' | 'ADVERTENCIA' | 'CRITICO' = 'CONFORME';

        if (!grade) {
          // Bloqueante: Alumno inscrito sin nota en esta materia
          subjectStatus = 'CRITICO';
          notes.push('Sin registro de calificación trimestral.');
          allIssues.push({
            severity: 'CRITICO',
            studentName: fullName,
            studentRude: student.rudeCode || undefined,
            subjectName: assignment.subject.name,
            message: 'No cuenta con registro de calificación para esta materia.',
          });
        } else {
          const { scoreSer, scoreSaber, scoreHacer, scoreAuto, totalScore, recoveryScore, finalScore } = grade;

          // 1. Verificación de dimensiones obligatorias
          if (scoreSer === null || scoreSaber === null || scoreHacer === null) {
            subjectStatus = 'CRITICO';
            notes.push('Dimensiones obligatorias incompletas (SER, SABER o HACER sin calificar).');
            allIssues.push({
              severity: 'CRITICO',
              studentName: fullName,
              studentRude: student.rudeCode || undefined,
              subjectName: assignment.subject.name,
              message: 'Dimensiones cuantitativas incompletas.',
            });
          }

          // 2. Verificación de rangos
          if (
            (scoreSer !== null && (scoreSer < 0 || scoreSer > 10)) ||
            (scoreSaber !== null && (scoreSaber < 0 || scoreSaber > 45)) ||
            (scoreHacer !== null && (scoreHacer < 0 || scoreHacer > 40)) ||
            (scoreAuto !== null && (scoreAuto < 0 || scoreAuto > 5))
          ) {
            subjectStatus = 'CRITICO';
            notes.push('Calificación fuera del rango oficial Ley 070.');
            allIssues.push({
              severity: 'CRITICO',
              studentName: fullName,
              studentRude: student.rudeCode || undefined,
              subjectName: assignment.subject.name,
              message: 'Nota excede el límite máximo legal (SER > 10, SABER > 45, HACER > 40 o AUTO > 5).',
            });
          }

          // 3. Verificación de suma
          if (totalScore !== null) {
            const expectedSum = (scoreSer || 0) + (scoreSaber || 0) + (scoreHacer || 0) + (scoreAuto || 0);
            if (totalScore !== expectedSum) {
              subjectStatus = 'CRITICO';
              notes.push(`Discrepancia en suma: total registrado ${totalScore} vs calculado ${expectedSum}.`);
              allIssues.push({
                severity: 'CRITICO',
                studentName: fullName,
                studentRude: student.rudeCode || undefined,
                subjectName: assignment.subject.name,
                message: `Inconsistencia en la sumatoria de dimensiones (${expectedSum} vs ${totalScore}).`,
              });
            }
          }

          // 4. Advertencias: Reforzamiento pendiente
          if (totalScore !== null && totalScore < 51) {
            if (recoveryScore === null) {
              if (subjectStatus !== 'CRITICO') subjectStatus = 'ADVERTENCIA';
              notes.push('Nota menor a 51 sin registro de reforzamiento.');
              allIssues.push({
                severity: 'ADVERTENCIA',
                studentName: fullName,
                studentRude: student.rudeCode || undefined,
                subjectName: assignment.subject.name,
                message: `Puntaje reprobatorio (${totalScore} pts) sin nota de reforzamiento asentada.`,
              });
            }
          }

          // 5. Advertencias: Autoevaluación en 0 o vacía
          if (scoreAuto === null || scoreAuto === 0) {
            if (subjectStatus !== 'CRITICO') subjectStatus = 'ADVERTENCIA';
            notes.push('Autoevaluación vacía o en 0 puntos.');
            allIssues.push({
              severity: 'ADVERTENCIA',
              studentName: fullName,
              studentRude: student.rudeCode || undefined,
              subjectName: assignment.subject.name,
              message: 'Autoevaluación del estudiante sin registrar.',
            });
          }
        }

        if (subjectStatus === 'CONFORME') {
          compliantGradesCount++;
        }

        if (subjectStatus === 'CRITICO') {
          studentWorstStatus = 'CRITICO';
        } else if (subjectStatus === 'ADVERTENCIA' && studentWorstStatus !== 'CRITICO') {
          studentWorstStatus = 'ADVERTENCIA';
        }

        subjectsGrades[assignment.id] = {
          assignmentId: assignment.id,
          subjectName: assignment.subject.name,
          scoreSer: grade?.scoreSer ?? null,
          scoreSaber: grade?.scoreSaber ?? null,
          scoreHacer: grade?.scoreHacer ?? null,
          scoreAuto: grade?.scoreAuto ?? null,
          totalScore: grade?.totalScore ?? null,
          recoveryScore: grade?.recoveryScore ?? null,
          finalScore: grade?.finalScore ?? null,
          status: subjectStatus,
          notes,
        };
      }

      studentsMatrix.push({
        enrollmentId: enrollment.id,
        studentId: student.id,
        rude: student.rudeCode,
        lastNamePaterno: student.lastNamePaterno || '',
        lastNameMaterno: student.lastNameMaterno || '',
        names: student.names,
        fullName,
        status: studentWorstStatus,
        subjectsGrades,
      });
    }

    const compliantStudentsCount = studentsMatrix.filter((s) => s.status === 'CONFORME').length;
    const warningStudentsCount = studentsMatrix.filter((s) => s.status === 'ADVERTENCIA').length;
    const criticalStudentsCount = studentsMatrix.filter((s) => s.status === 'CRITICO').length;

    const compliancePercentage =
      classroom.enrollments.length > 0
        ? Math.round((compliantStudentsCount / classroom.enrollments.length) * 100)
        : 100;

    return {
      classroom: {
        id: classroom.id,
        courseTitle: `${classroom.grade} ${classroom.section} (${classroom.level})`,
        academicYear: classroom.academicYear.year,
      },
      trimester: {
        id: trimester.id,
        name: trimester.name,
        isOpen: trimester.isOpen,
      },
      subjects: classroom.subjectAssignments.map((ta) => ({
        assignmentId: ta.id,
        subjectId: ta.subject.id,
        subjectName: ta.subject.name,
        teacherName: ta.teacher.fullName,
      })),
      summary: {
        totalStudents: classroom.enrollments.length,
        totalSubjects: classroom.subjectAssignments.length,
        compliantStudentsCount,
        warningStudentsCount,
        criticalStudentsCount,
        compliancePercentage,
        isSieReady: criticalStudentsCount === 0,
      },
      issues: allIssues,
      matrix: studentsMatrix,
    };
  }
}
