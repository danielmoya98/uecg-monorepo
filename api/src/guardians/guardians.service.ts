import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { EncryptionService } from '../common/services/encryption.service'; // 🔥 IMPORTADO
import { AttendanceService } from '../attendance/attendance.service';
import { FilesService } from '../files/files.service';
import { DisciplineService } from '../discipline/discipline.service';
import { CreateJustificationRequestDto } from './dto/create-justification-request.dto';
import { CURRENT_ENROLLMENT } from '../common/account-standing';

@Injectable()
export class GuardiansService {
  constructor(
    private prisma: PrismaService,
    private encryptionService: EncryptionService, // 🔥 INYECTADO
    private attendanceService: AttendanceService,
    private disciplineService: DisciplineService,
    private files: FilesService,
  ) {}

  /**
   * Verifica que el usuario sea tutor del estudiante. Es la única puerta de
   * acceso a los datos de un hijo desde la app móvil.
   */
  async assertGuardianOfStudent(userId: string, studentId: string) {
    const guardian = await this.prisma.guardian.findFirst({
      where: { user: { id: userId } },
      select: { id: true },
    });
    if (!guardian) {
      throw new ForbiddenException(
        'No tienes un perfil de tutor asociado a esta cuenta.',
      );
    }

    const relation = await this.prisma.studentGuardian.findUnique({
      where: { studentId_guardianId: { studentId, guardianId: guardian.id } },
      select: { studentId: true },
    });
    if (!relation) {
      throw new ForbiddenException(
        'No tienes vinculación familiar registrada con este estudiante.',
      );
    }
    return guardian.id;
  }

  async getChildAttendanceSummary(
    userId: string,
    studentId: string,
    month?: string,
  ) {
    await this.assertGuardianOfStudent(userId, studentId);
    return this.attendanceService.getAttendanceSummaryForStudent(
      studentId,
      month,
    );
  }

  async getChildDiscipline(userId: string, studentId: string) {
    await this.assertGuardianOfStudent(userId, studentId);
    return this.disciplineService.getDisciplinaryRecordsForStudent(studentId);
  }

  async getChildJustifications(userId: string, studentId: string) {
    await this.assertGuardianOfStudent(userId, studentId);
    return this.attendanceService.getJustificationsForStudent(studentId);
  }

  async getChildJustificationWindow(userId: string, studentId: string) {
    await this.assertGuardianOfStudent(userId, studentId);
    return this.attendanceService.getJustificationWindowForStudent(studentId);
  }

  async requestChildJustification(
    userId: string,
    studentId: string,
    dto: CreateJustificationRequestDto,
    document?: Buffer,
  ) {
    await this.assertGuardianOfStudent(userId, studentId);
    return this.attendanceService.createGuardianJustificationRequest(
      studentId,
      dto,
      document && (() => this.files.save('JUSTIFICATION', document, userId)),
    );
  }

  /** Feriados de la gestión activa (el rol PADRE no tiene permisos de asistencia). */
  async getHolidays() {
    const activeYear = await this.prisma.academicYear.findFirst({
      where: { status: 'ACTIVE' },
      select: { id: true },
    });
    if (!activeYear) return [];
    return this.attendanceService.getHolidays(activeYear.id);
  }

  async getMyProfileAndStudents(userId: string) {
    // 1. Buscamos al usuario y navegamos por las relaciones hasta el aula
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        role: true,
        guardian: {
          include: {
            students: {
              include: {
                student: {
                  include: {
                    // Traemos solo la inscripción del año activo para saber su curso actual
                    enrollments: {
                      where: CURRENT_ENROLLMENT,
                      include: { classroom: true },
                      orderBy: { date: 'desc' },
                      take: 1,
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!user || !user.guardian) {
      throw new NotFoundException(
        'No se encontró el perfil de tutor asociado a esta cuenta.',
      );
    }

    // 2. Formateamos los datos exactamente como los pide el Frontend (Flutter)
    const studentsMapped = user.guardian.students.map((pivot) => {
      const student = pivot.student;
      const currentEnrollment = student.enrollments[0];

      // Armamos el nombre del curso (Ej: "3ro A" o "Sin Asignar")
      let courseString = 'Sin Asignar';
      if (currentEnrollment && currentEnrollment.classroom) {
        courseString = `${currentEnrollment.classroom.grade} "${currentEnrollment.classroom.section}"`;
      }

      // 🔥 DESENCRIPTAMOS EL CI ANTES DE MANDARLO A FLUTTER
      const decryptedCi = student.ci
        ? this.encryptionService.decrypt(student.ci)
        : null;

      return {
        id: student.id,
        firstName: student.names.split(' ')[0], // Solo el primer nombre para la UI
        lastName:
          `${student.lastNamePaterno || ''} ${student.lastNameMaterno || ''}`.trim(),
        course: courseString,
        level: currentEnrollment?.classroom?.level ?? null,
        allowsAutonomousDeparture: student.allowsAutonomousDeparture ?? false,
        gender: student.gender,
        relationship: pivot.relationship,
        // Sin inscripción vigente (egresó o no continuó): solo consulta.
        enrolled: !!currentEnrollment,
        ci: decryptedCi, // 🔥 Envíamos el dato limpio
      };
    });

    // 3. Retornamos el contrato JSON estricto
    return {
      success: true,
      data: {
        id: user.id,
        // Accedemos al nombre de la tabla relacionada (Si es null por seguridad, mandamos 'PADRE')
        role: user.role?.name || 'PADRE',
        firstName: user.guardian.names.split(' ')[0], // Solo el primer nombre
        lastName:
          `${user.guardian.lastNamePaterno || ''} ${user.guardian.lastNameMaterno || ''}`.trim(),
        // PADRE / MADRE / TUTOR: la app lo usa para el avatar del tutor.
        relationship: user.guardian.students[0]?.relationship ?? null,
        students: studentsMapped,
        readOnly: studentsMapped.length > 0 && studentsMapped.every((s) => !s.enrolled),
      },
    };
  }
}
