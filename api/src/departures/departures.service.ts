import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { SystemPermissions } from '../auth/constants/permissions.constant';
import { isGuardianOfStudent } from '../common/helpers/student-access.helper';
import { IdentityService } from '../identity/identity.service';
import { FirebaseService } from '../firebase/firebase.service';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';
import * as QRCode from 'qrcode';
import { CreateTemporaryPassDto } from './dto/create-temporary-pass.dto';
import { RecordDepartureDto } from './dto/record-departure.dto';
import { RecordHallwayCheckDto } from './dto/record-hallway-check.dto';
import { SystemNotificationsService } from '../system-notifications/system-notifications.service';
import { EncryptionService } from '../common/services/encryption.service';
import { assertStudentEnrolled } from '../common/account-standing';

@Injectable()
export class DeparturesService {
  private readonly logger = new Logger(DeparturesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly identityService: IdentityService,
    private readonly firebaseService: FirebaseService,
    private readonly configService: ConfigService,
    private readonly notificationsService: SystemNotificationsService,
    private readonly encryptionService: EncryptionService,
  ) {}

  private getQrSecretKey(): string {
    return this.configService.get<string>('QR_SECRET') || 'dev_qr_secret_key_fallback_uecg';
  }

  // =========================================================================
  // 1. ESCÁNER INTELIGENTE DE PORTERÍA (Carnet QR Alumno o Pase Temporal)
  // =========================================================================
  async verifyDepartureScan(scannedQr: string) {
    const trimmed = scannedQr.trim();

    // Caso A: El QR escaneado corresponde a un Pase Temporal de Terceros
    if (trimmed.startsWith('temp_pass_')) {
      return this.verifyTemporaryPass(trimmed);
    }

    // Caso B: El QR escaneado corresponde al Carnet Físico del Estudiante
    return this.verifyStudentCarnetForDeparture(trimmed);
  }

  /** Lista que el celular del portero guarda para cuando no haya internet. */
  offlineCards() {
    return this.identityService.offlineCards();
  }

  private async verifyTemporaryPass(qrToken: string) {
    const pass = await this.prisma.temporaryPickupPass.findUnique({
      where: { qrToken },
      include: {
        student: {
          include: {
            enrollments: {
              where: { academicYear: { status: 'ACTIVE' } },
              include: { classroom: true },
              take: 1,
            },
          },
        },
        requestedByGuardian: {
          include: { user: true },
        },
      },
    });

    if (!pass) {
      throw new NotFoundException('Pase temporal no encontrado o código corrupto.');
    }

    const now = new Date();
    const isExpired = new Date(pass.validUntil).getTime() < now.getTime();
    const effectiveStatus = pass.status === 'ACTIVE' && isExpired ? 'EXPIRED' : pass.status;

    const student = pass.student;
    const enrollment = student.enrollments[0];
    const classroom = enrollment?.classroom;

    return {
      scanType: 'TEMPORARY_PASS' as const,
      passId: pass.id,
      status: effectiveStatus,
      isUsable: effectiveStatus === 'ACTIVE',
      authorizedPerson: {
        name: pass.authorizedPersonName,
        ci: pass.authorizedPersonCi,
        relationship: pass.relationship,
      },
      validDate: pass.validDate,
      validUntil: pass.validUntil,
      notes: pass.notes,
      student: {
        id: student.id,
        fullName: `${student.lastNamePaterno || ''} ${student.lastNameMaterno || ''} ${student.names}`.trim(),
        rudeCode: student.rudeCode,
        classroom: classroom ? `${classroom.grade} "${classroom.section}" - ${classroom.level}` : 'Sin Aula',
        level: classroom?.level || 'PRIMARIA',
      },
      requestedBy: {
        fullName: `${pass.requestedByGuardian.lastNamePaterno || ''} ${pass.requestedByGuardian.names}`.trim(),
        phone: this.encryptionService.decrypt(pass.requestedByGuardian.phone),
      },
    };
  }

  private async verifyStudentCarnetForDeparture(scannedToken: string) {
    // Valida criptografía HMAC del carnet
    const studentId = await this.identityService.validateQrToken(scannedToken);

    const student = await this.prisma.student.findUnique({
      where: { id: studentId },
      include: {
        enrollments: {
          where: { academicYear: { status: 'ACTIVE' } },
          include: { classroom: true },
          take: 1,
        },
        guardians: {
          include: {
            guardian: {
              include: {
                user: {
                  select: { id: true, email: true, status: true },
                },
              },
            },
          },
        },
        temporaryPasses: {
          where: {
            status: 'ACTIVE',
            validUntil: { gte: new Date() },
          },
          orderBy: { validUntil: 'asc' },
        },
      },
    });

    if (!student) {
      throw new NotFoundException('Estudiante no encontrado en el sistema.');
    }

    const currentEnrollment = student.enrollments[0];
    const classroom = currentEnrollment?.classroom;
    const isPrimaria = classroom?.level === 'PRIMARIA';
    const isSecundaria = classroom?.level === 'SECUNDARIA';

    // Regla de Retiro Autónomo: Solo Secundaria con autorización expresa
    const canLeaveAlone = isSecundaria && student.allowsAutonomousDeparture;
    let autonomousBlockedReason: string | null = null;
    if (isPrimaria) {
      autonomousBlockedReason =
        'Estudiante de Nivel PRIMARIA: Está estrictamente prohibido el retiro no acompañado. Requiere presencia de tutor autorizado o pase temporal.';
    } else if (isSecundaria && !student.allowsAutonomousDeparture) {
      autonomousBlockedReason =
        'Estudiante de Secundaria sin autorización de retiro autónomo registrada por sus tutores.';
    }

    // Lista de tutores con permiso de retiro
    const authorizedGuardians = student.guardians.map((sg) => ({
      guardianId: sg.guardian.id,
      userId: sg.guardian.user?.id || null,
      fullName: `${sg.guardian.lastNamePaterno || ''} ${sg.guardian.lastNameMaterno || ''} ${sg.guardian.names}`.trim(),
      relationship: sg.relationship,
      phone: this.encryptionService.decrypt(sg.guardian.phone),
      canPickUp: sg.canPickUp,
      pickupNotes: sg.pickupNotes,
    }));

    // Pases temporales activos hoy
    const activePasses = student.temporaryPasses.map((p) => ({
      id: p.id,
      authorizedPersonName: p.authorizedPersonName,
      authorizedPersonCi: p.authorizedPersonCi,
      relationship: p.relationship,
      validUntil: p.validUntil,
      notes: p.notes,
    }));

    return {
      scanType: 'STUDENT_CARNET' as const,
      student: {
        id: student.id,
        fullName: `${student.lastNamePaterno || ''} ${student.lastNameMaterno || ''} ${student.names}`.trim(),
        rudeCode: student.rudeCode,
        classroom: classroom ? `${classroom.grade} "${classroom.section}" - ${classroom.level}` : 'Sin Aula',
        level: classroom?.level || 'PRIMARIA',
        allowsAutonomousDeparture: student.allowsAutonomousDeparture,
      },
      departureRules: {
        canLeaveAlone,
        autonomousBlockedReason,
        isPrimaria,
      },
      authorizedGuardians,
      activeTemporaryPasses: activePasses,
    };
  }

  // =========================================================================
  // 2. REGISTRAR SALIDA Y DISPARAR NOTIFICACIÓN CRUZADA INMEDIATA
  // =========================================================================
  async recordDeparture(dto: RecordDepartureDto, verifiedByUserId: string) {
    const student = await this.prisma.student.findUnique({
      where: { id: dto.studentId },
      include: {
        enrollments: {
          where: { academicYear: { status: 'ACTIVE' } },
          include: { classroom: true },
          take: 1,
        },
        guardians: {
          include: {
            guardian: {
              include: {
                user: {
                  include: {
                    sessions: {
                      where: { fcmToken: { not: null } },
                      select: { fcmToken: true },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!student) {
      throw new NotFoundException('Estudiante no encontrado');
    }

    const currentEnrollment = student.enrollments[0];
    const classroom = currentEnrollment?.classroom;

    // 1. Verificación de Reglas por Nivel
    if (dto.departureType === 'AUTONOMOUS') {
      if (classroom?.level === 'PRIMARIA') {
        throw new BadRequestException(
          'Infracción de seguridad: Los estudiantes de Primaria tienen prohibida la salida autónoma.',
        );
      }
      if (!student.allowsAutonomousDeparture) {
        throw new BadRequestException(
          'El estudiante de Secundaria no tiene habilitado el retiro autónomo sin acompañante.',
        );
      }
    }

    // 2. Si se utiliza un Pase Temporal, validarlo y quemarlo
    if (dto.departureType === 'TEMPORARY_PASS') {
      if (!dto.temporaryPassId) {
        throw new BadRequestException('Se requiere el ID del pase temporal para este tipo de salida.');
      }

      const pass = await this.prisma.temporaryPickupPass.findUnique({
        where: { id: dto.temporaryPassId },
      });

      if (!pass || pass.studentId !== student.id) {
        throw new NotFoundException('Pase temporal no coincide con el estudiante.');
      }

      if (pass.status !== 'ACTIVE' || new Date(pass.validUntil).getTime() < Date.now()) {
        throw new BadRequestException('El pase temporal ya ha sido utilizado o ha caducado.');
      }

      // Marcamos el pase como USADO de inmediato
      await this.prisma.temporaryPickupPass.update({
        where: { id: pass.id },
        data: {
          status: 'USED',
          usedAt: new Date(),
          verifiedById: verifiedByUserId,
        },
      });
    }

    // 3. Crear el registro oficial de salida en la Base de Datos
    const departure = await this.prisma.studentDeparture.create({
      data: {
        studentId: student.id,
        departureType: dto.departureType,
        pickedUpByName: dto.pickedUpByName,
        pickedUpByCi: dto.pickedUpByCi || null,
        relationship: dto.relationship,
        temporaryPassId: dto.temporaryPassId || null,
        verifiedById: verifiedByUserId,
        notes: dto.notes || null,
      },
    });

    // 4. NOTIFICACIÓN CRUZADA INMEDIATA (Push FCM) a los Progenitores
    let crossNotifiedCount = 0;
    let guardiansNotified = 0;
    try {
      const sent = await this.sendCrossNotification(student, dto, departure.timestamp);
      crossNotifiedCount = sent.pushDevices;
      guardiansNotified = sent.inAppUsers;
      await this.prisma.studentDeparture.update({
        where: { id: departure.id },
        data: { crossNotifiedCount },
      });
    } catch (err) {
      this.logger.error('Error al enviar notificación cruzada push:', err);
    }

    const studentFullName = `${student.lastNamePaterno || ''} ${student.lastNameMaterno || ''} ${student.names}`.trim();

    return {
      message: 'Salida escolar autorizada y registrada exitosamente.',
      departureId: departure.id,
      studentName: studentFullName,
      departureType: dto.departureType,
      pickedUpBy: `${dto.pickedUpByName} (${dto.relationship})`,
      timestamp: departure.timestamp,
      crossNotifiedCount,
      guardiansNotified,
    };
  }

  /**
   * Avisa a los tutores del estudiante (excepto a quien lo retiró en persona):
   * aviso en la bandeja de la app (+ SSE) para todos los que tienen cuenta y push FCM
   * a sus dispositivos registrados.
   */
  private async sendCrossNotification(
    student: any,
    dto: RecordDepartureDto,
    timestamp: Date,
  ): Promise<{ pushDevices: number; inAppUsers: number }> {
    const studentName = `${student.names}`;
    // Hora de Bolivia: el servidor (Render) corre en UTC.
    const timeFormatted = timestamp.toLocaleTimeString('es-BO', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
      timeZone: 'America/La_Paz',
    });

    const tokensToNotify: string[] = [];
    const userIds: string[] = [];

    student.guardians.forEach((sg: any) => {
      const guardian = sg.guardian;
      const guardianFullName = `${guardian.lastNamePaterno || ''} ${guardian.names}`.trim().toLowerCase();
      const pickedUpLower = dto.pickedUpByName.trim().toLowerCase();

      // Si el retiro fue por tutor presencial y coincide con este tutor, omitimos (notificación cruzada hacia el OTRO)
      const isThePersonWhoPickedUp =
        dto.departureType === 'TUTOR_PICKUP' &&
        (guardianFullName.includes(pickedUpLower) || pickedUpLower.includes(guardianFullName));

      if (isThePersonWhoPickedUp) return;
      if (guardian.user?.id) userIds.push(guardian.user.id);
      guardian.user?.sessions?.forEach((s: any) => {
        if (s.fcmToken) tokensToNotify.push(s.fcmToken);
      });
    });

    let title = `🛡️ Retiro Escolar Seguro: ${studentName}`;
    let body = `${studentName} fue retirado(a) de la UECG por ${dto.pickedUpByName} (${dto.relationship}) a las ${timeFormatted}.`;

    if (dto.departureType === 'AUTONOMOUS') {
      title = `🚶 Salida Escolar Autónoma: ${studentName}`;
      body = `${studentName} registró su salida de la institución educativa a las ${timeFormatted}.`;
    } else if (dto.departureType === 'TEMPORARY_PASS') {
      title = `⚠️ Retiro por Pase Temporal: ${studentName}`;
      body = `${studentName} fue entregado(a) a ${dto.pickedUpByName} (Pase Autorizado) a las ${timeFormatted}.`;
    }

    // 1. Bandeja de la app: queda aunque el tutor no tenga push activo.
    let inAppUsers = 0;
    if (userIds.length > 0) {
      const created = await Promise.allSettled(
        userIds.map((userId) =>
          this.notificationsService.createNotification(userId, {
            type: dto.departureType === 'TEMPORARY_PASS' ? 'WARNING' : 'INFO',
            title,
            message: body,
            metadata: {
              type: 'STUDENT_DEPARTURE',
              studentId: student.id,
              departureType: dto.departureType,
              timestamp: timestamp.toISOString(),
            },
          } as any, { push: false }),
        ),
      );
      inAppUsers = created.filter((r) => r.status === 'fulfilled').length;
    }

    // 2. Push a los dispositivos registrados.
    if (tokensToNotify.length === 0) {
      this.logger.log(`Sin dispositivos con push para la salida de ${studentName}; aviso en bandeja a ${inAppUsers} tutor(es).`);
      return { pushDevices: 0, inAppUsers };
    }

    await this.firebaseService.sendMulticastNotification(tokensToNotify, title, body, {
      type: 'STUDENT_DEPARTURE',
      studentId: student.id,
      timestamp: timestamp.toISOString(),
      departureType: dto.departureType,
    });

    this.logger.log(`Notificación cruzada de retiro enviada a ${tokensToNotify.length} dispositivos.`);
    return { pushDevices: tokensToNotify.length, inAppUsers };
  }


  // =========================================================================
  // 3. PASES TEMPORALES PARA TERCEROS (Abuela, Tío, Transporte)
  // =========================================================================
  async createTemporaryPass(dto: CreateTemporaryPassDto, guardianUserId: string) {
    // 1. Verificar que el usuario sea tutor del estudiante
    const guardianUser = await this.prisma.user.findUnique({
      where: { id: guardianUserId },
      include: { guardian: true },
    });

    if (!guardianUser?.guardian) {
      throw new ForbiddenException('Solo los tutores registrados pueden emitir pases temporales.');
    }

    const relation = await this.prisma.studentGuardian.findUnique({
      where: {
        studentId_guardianId: {
          studentId: dto.studentId,
          guardianId: guardianUser.guardian.id,
        },
      },
    });

    if (!relation) {
      throw new ForbiddenException('No tiene potestad de tutor sobre el estudiante seleccionado.');
    }
    await assertStudentEnrolled(this.prisma, dto.studentId);

    // 2. Generar token único firmado HMAC
    const rawPayload = `temp_pass_${dto.studentId}_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    const hash = crypto
      .createHmac('sha256', this.getQrSecretKey())
      .update(rawPayload)
      .digest('hex')
      .slice(0, 10);
    const qrToken = `${rawPayload}:${hash}`;

    // 3. Generar imagen DataURL para compartir
    const qrDataUrl = await QRCode.toDataURL(qrToken, {
      errorCorrectionLevel: 'H',
      margin: 1,
      color: { dark: '#000000', light: '#FFFFFF' },
    });

    // 4. Guardar en Base de Datos
    const pass = await this.prisma.temporaryPickupPass.create({
      data: {
        studentId: dto.studentId,
        requestedByGuardianId: guardianUser.guardian.id,
        authorizedPersonName: dto.authorizedPersonName.trim(),
        authorizedPersonCi: dto.authorizedPersonCi.trim(),
        relationship: dto.relationship.trim().toUpperCase(),
        validDate: new Date(dto.validDate),
        validUntil: new Date(dto.validUntil),
        qrToken,
        notes: dto.notes?.trim() || null,
        status: 'ACTIVE',
      },
      include: {
        student: {
          select: {
            id: true,
            names: true,
            lastNamePaterno: true,
            lastNameMaterno: true,
          },
        },
      },
    });

    return {
      message: 'Pase temporal generado exitosamente.',
      pass,
      qrCodeDataUrl: qrDataUrl,
    };
  }

  async getMyTemporaryPasses(guardianUserId: string, studentId?: string) {
    const guardianUser = await this.prisma.user.findUnique({
      where: { id: guardianUserId },
      include: { guardian: true },
    });

    if (!guardianUser?.guardian) {
      throw new ForbiddenException('Perfil de tutor no encontrado.');
    }

    const where: any = {
      requestedByGuardianId: guardianUser.guardian.id,
    };
    if (studentId) where.studentId = studentId;

    return this.prisma.temporaryPickupPass.findMany({
      where,
      include: {
        student: {
          select: {
            id: true,
            names: true,
            lastNamePaterno: true,
            lastNameMaterno: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }

  async cancelTemporaryPass(passId: string, guardianUserId: string) {
    const guardianUser = await this.prisma.user.findUnique({
      where: { id: guardianUserId },
      include: { guardian: true },
    });

    const pass = await this.prisma.temporaryPickupPass.findUnique({
      where: { id: passId },
    });

    if (!pass) throw new NotFoundException('Pase temporal no encontrado.');
    if (pass.requestedByGuardianId !== guardianUser?.guardian?.id) {
      throw new ForbiddenException('No tiene permisos para cancelar este pase.');
    }

    if (pass.status !== 'ACTIVE') {
      throw new BadRequestException('El pase ya no está activo.');
    }

    await this.prisma.temporaryPickupPass.update({
      where: { id: passId },
      data: { status: 'CANCELLED' },
    });

    return { message: 'Pase temporal cancelado con éxito.' };
  }

  // =========================================================================
  // 4. RETIRO AUTÓNOMO PARA SECUNDARIA
  // =========================================================================
  async toggleAutonomousDeparture(
    studentId: string,
    allows: boolean,
    user?: AuthenticatedUser,
  ) {
    if (user) {
      // Personal con gestión escolar o el tutor vinculado al estudiante.
      const perms = user.permissions ?? [];
      const isStaff = [
        SystemPermissions.MANAGE_ALL,
        SystemPermissions.MANAGE_ALL_ATTENDANCE,
        SystemPermissions.READ_ALL_ATTENDANCE,
        SystemPermissions.UPDATE_ALL_STUDENT,
        SystemPermissions.MANAGE_ALL_DISCIPLINE,
      ].some((p) => perms.includes(p));
      if (
        !isStaff &&
        !(await isGuardianOfStudent(this.prisma, user.userId, studentId))
      ) {
        throw new ForbiddenException(
          'No tienes permiso para modificar el retiro autónomo de este estudiante.',
        );
      }
      await assertStudentEnrolled(this.prisma, studentId);
    }

    const student = await this.prisma.student.findUnique({
      where: { id: studentId },
      include: {
        enrollments: {
          where: { academicYear: { status: 'ACTIVE' } },
          include: { classroom: true },
          take: 1,
        },
      },
    });

    if (!student) throw new NotFoundException('Estudiante no encontrado.');

    const level = student.enrollments[0]?.classroom?.level;
    if (level === 'PRIMARIA' && allows) {
      throw new BadRequestException(
        'Incompatible: No se puede habilitar salida autónoma para alumnos de Primaria.',
      );
    }

    const updated = await this.prisma.student.update({
      where: { id: studentId },
      data: { allowsAutonomousDeparture: allows },
    });

    return {
      message: `Retiro autónomo ${allows ? 'habilitado' : 'inhabilitado'} para el estudiante.`,
      allowsAutonomousDeparture: updated.allowsAutonomousDeparture,
    };
  }

  // =========================================================================
  // 5. INSPECTOR DE PASILLO (Hallway Check)
  // =========================================================================
  async checkHallwayStudent(scannedQr: string, inspectorUserId: string, dto?: RecordHallwayCheckDto) {
    const studentId = await this.identityService.validateQrToken(scannedQr);

    const student = await this.prisma.student.findUnique({
      where: { id: studentId },
      include: {
        enrollments: {
          where: { academicYear: { status: 'ACTIVE' } },
          include: { classroom: true },
          take: 1,
        },
      },
    });

    if (!student) throw new NotFoundException('Estudiante no encontrado.');

    const currentEnrollment = student.enrollments[0];
    const classroom = currentEnrollment?.classroom;

    // Obtenemos día actual (1 = Lunes, ..., 5 = Viernes)
    const today = new Date();
    const dayOfWeek = today.getDay(); // 0 = Domingo, 1 = Lunes, ...

    // Buscamos los bloques del día
    let expectedSubject = 'Sin Asignatura en este Momento';
    let expectedTeacher = 'Sin Docente Asignado';

    if (classroom && dayOfWeek >= 1 && dayOfWeek <= 5) {
      const nowTimeStr = today.toTimeString().slice(0, 5); // HH:MM

      // Buscamos si hay un periodo activo en este horario
      const activePeriod = await this.prisma.classPeriod.findFirst({
        where: {
          isActive: true,
          startTime: { lte: nowTimeStr },
          endTime: { gte: nowTimeStr },
        },
      });

      if (activePeriod) {
        const slot = await this.prisma.scheduleSlot.findFirst({
          where: {
            classroomId: classroom.id,
            dayOfWeek,
            classPeriodId: activePeriod.id,
          },
          include: {
            teacherAssignment: {
              include: {
                subject: true,
                teacher: true,
              },
            },
          },
        });

        if (slot) {
          expectedSubject = slot.teacherAssignment.subject.name;
          expectedTeacher = slot.teacherAssignment.teacher.fullName;
        }
      }
    }

    // Registramos la verificación de pasillo
    const log = await this.prisma.hallwayCheckLog.create({
      data: {
        studentId: student.id,
        inspectorId: inspectorUserId,
        expectedSubject,
        expectedTeacher,
        classroomName: classroom ? `${classroom.grade} "${classroom.section}"` : null,
        hasHallwayPass: dto?.hasHallwayPass ?? false,
        reason: dto?.reason?.trim() || null,
      },
    });

    return {
      student: {
        id: student.id,
        fullName: `${student.lastNamePaterno || ''} ${student.lastNameMaterno || ''} ${student.names}`.trim(),
        rudeCode: student.rudeCode,
        classroom: classroom ? `${classroom.grade} "${classroom.section}" - ${classroom.level}` : 'Sin Aula',
      },
      scheduleCheck: {
        expectedSubject,
        expectedTeacher,
        timestamp: log.timestamp,
        hasHallwayPass: log.hasHallwayPass,
      },
      logId: log.id,
    };
  }

  // =========================================================================
  // 6. HISTORIAL DE SALIDAS (Auditoría de Portería)
  // =========================================================================
  async getDeparturesHistory(params: {
    classroomId?: string;
    date?: string;
    page?: number;
    limit?: number;
  }) {
    const page = Math.max(1, params.page || 1);
    // Tope de página: evita volcar toda la tabla en una sola respuesta.
    const limit = Math.min(Math.max(1, params.limit || 50), DeparturesService.MAX_HISTORY_LIMIT);
    const skip = (page - 1) * limit;

    const where: any = {};

    if (params.date) {
      const range = DeparturesService.boliviaDayRange(params.date);
      where.timestamp = { gte: range.start, lt: range.end };
    }

    if (params.classroomId) {
      where.student = {
        enrollments: {
          some: {
            classroomId: params.classroomId,
            academicYear: { status: 'ACTIVE' },
          },
        },
      };
    }

    const [total, departures] = await Promise.all([
      this.prisma.studentDeparture.count({ where }),
      this.prisma.studentDeparture.findMany({
        where,
        include: {
          student: {
            include: {
              enrollments: {
                where: { academicYear: { status: 'ACTIVE' } },
                include: { classroom: true },
                take: 1,
              },
            },
          },
          verifiedBy: {
            select: { id: true, fullName: true, email: true },
          },
        },
        orderBy: { timestamp: 'desc' },
        skip,
        take: limit,
      }),
    ]);

    return {
      data: departures.map((d) => ({
        id: d.id,
        studentId: d.studentId,
        studentName: `${d.student.lastNamePaterno || ''} ${d.student.lastNameMaterno || ''} ${d.student.names}`.trim(),
        rudeCode: d.student.rudeCode,
        classroom: d.student.enrollments[0]?.classroom
          ? `${d.student.enrollments[0].classroom.grade} "${d.student.enrollments[0].classroom.section}" - ${d.student.enrollments[0].classroom.level}`
          : 'Sin Aula',
        departureType: d.departureType,
        pickedUpByName: d.pickedUpByName,
        pickedUpByCi: d.pickedUpByCi,
        relationship: d.relationship,
        verifiedBy: d.verifiedBy.fullName,
        timestamp: d.timestamp,
        crossNotifiedCount: d.crossNotifiedCount,
        notes: d.notes,
      })),
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  // =========================================================================
  // 7. RESUMEN DIARIO DE PORTERÍA (panel móvil del portero)
  // =========================================================================
  static readonly MAX_HISTORY_LIMIT = 200;
  private static readonly BOLIVIA_OFFSET = '-04:00'; // America/La_Paz, sin horario de verano

  /** Fecha de hoy (YYYY-MM-DD) en Bolivia. */
  static boliviaToday(now = new Date()): string {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/La_Paz',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(now);
  }

  /**
   * Rango [inicio, fin) del día civil en Bolivia. Antes se usaba la hora local del
   * servidor (UTC en Render), lo que corría el día 4 horas.
   */
  static boliviaDayRange(date: string): { start: Date; end: Date } {
    const day = /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : '';
    if (!day) throw new BadRequestException('La fecha debe tener el formato AAAA-MM-DD.');
    const start = new Date(`${day}T00:00:00${DeparturesService.BOLIVIA_OFFSET}`);
    if (Number.isNaN(start.getTime())) throw new BadRequestException('Fecha inválida.');
    return { start, end: new Date(start.getTime() + 24 * 60 * 60 * 1000) };
  }

  async getDailySummary(date?: string) {
    const day = date || DeparturesService.boliviaToday();
    const { start, end } = DeparturesService.boliviaDayRange(day);
    const where = { timestamp: { gte: start, lt: end } };

    const [byType, departures, hallwayChecks, hallwayWithoutPass, activePasses, last] = await Promise.all([
      this.prisma.studentDeparture.groupBy({ by: ['departureType'], where, _count: { _all: true } }),
      this.prisma.studentDeparture.findMany({ where, select: { timestamp: true } }),
      this.prisma.hallwayCheckLog.count({ where }),
      this.prisma.hallwayCheckLog.count({ where: { ...where, hasHallwayPass: false } }),
      this.prisma.temporaryPickupPass.count({
        // Pases que siguen vigentes y vencen dentro del día consultado.
        where: { status: 'ACTIVE', validUntil: { gte: new Date(), lt: end } },
      }),
      this.prisma.studentDeparture.findFirst({
        where,
        orderBy: { timestamp: 'desc' },
        include: { student: true },
      }),
    ]);

    const counts: Record<string, number> = { TUTOR_PICKUP: 0, TEMPORARY_PASS: 0, AUTONOMOUS: 0 };
    for (const row of byType) counts[row.departureType] = row._count._all;

    // Salidas por hora local de Bolivia (UTC-4).
    const byHour: Record<number, number> = {};
    for (const d of departures) {
      const hour = (d.timestamp.getUTCHours() + 20) % 24;
      byHour[hour] = (byHour[hour] || 0) + 1;
    }

    return {
      date: day,
      total: departures.length,
      byType: counts,
      byHour: Object.entries(byHour)
        .map(([hour, count]) => ({ hour: Number(hour), count }))
        .sort((a, b) => a.hour - b.hour),
      hallwayChecks,
      hallwayWithoutPass,
      activeTemporaryPasses: activePasses,
      lastDeparture: last
        ? {
            id: last.id,
            studentName: `${last.student.lastNamePaterno || ''} ${last.student.lastNameMaterno || ''} ${last.student.names}`.trim(),
            pickedUpByName: last.pickedUpByName,
            relationship: last.relationship,
            departureType: last.departureType,
            timestamp: last.timestamp,
          }
        : null,
    };
  }

  // =========================================================================
  // 8. HISTORIAL DE CONTROLES DE PASILLO (Dirección / portería)
  // =========================================================================
  private static studentName(st: { lastNamePaterno?: string | null; lastNameMaterno?: string | null; names: string }) {
    return `${st.lastNamePaterno || ''} ${st.lastNameMaterno || ''} ${st.names}`.replace(/\s+/g, ' ').trim();
  }

  async getHallwayChecks(params: { date?: string; page?: number; limit?: number; withoutPassOnly?: boolean }) {
    const day = params.date || DeparturesService.boliviaToday();
    const { start, end } = DeparturesService.boliviaDayRange(day);
    const page = Math.max(1, params.page || 1);
    const limit = Math.min(Math.max(1, params.limit || 50), DeparturesService.MAX_HISTORY_LIMIT);
    const where = {
      timestamp: { gte: start, lt: end },
      ...(params.withoutPassOnly ? { hasHallwayPass: false } : {}),
    };

    const [total, rows] = await Promise.all([
      this.prisma.hallwayCheckLog.count({ where }),
      this.prisma.hallwayCheckLog.findMany({
        where,
        include: {
          student: { select: { id: true, names: true, lastNamePaterno: true, lastNameMaterno: true, rudeCode: true } },
          inspector: { select: { fullName: true } },
        },
        orderBy: { timestamp: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    return {
      data: rows.map((r) => ({
        id: r.id,
        studentId: r.studentId,
        studentName: DeparturesService.studentName(r.student),
        rudeCode: r.student.rudeCode,
        classroom: r.classroomName || 'Sin aula',
        expectedSubject: r.expectedSubject,
        expectedTeacher: r.expectedTeacher,
        hasHallwayPass: r.hasHallwayPass,
        reason: r.reason,
        inspector: r.inspector.fullName,
        timestamp: r.timestamp,
      })),
      meta: { total, page, limit, totalPages: Math.ceil(total / limit), date: day },
    };
  }

  // =========================================================================
  // 9. PASES TEMPORALES DEL DÍA (vista de Dirección)
  // =========================================================================
  async getPassesForDay(params: { date?: string; status?: string }) {
    const day = params.date || DeparturesService.boliviaToday();
    const { start, end } = DeparturesService.boliviaDayRange(day);
    const now = Date.now();

    const passes = await this.prisma.temporaryPickupPass.findMany({
      where: { validUntil: { gte: start, lt: end } },
      include: {
        student: {
          select: {
            id: true,
            names: true,
            lastNamePaterno: true,
            lastNameMaterno: true,
            enrollments: {
              where: { academicYear: { status: 'ACTIVE' } },
              include: { classroom: true },
              take: 1,
            },
          },
        },
        requestedByGuardian: { select: { names: true, lastNamePaterno: true } },
        verifiedBy: { select: { fullName: true } },
      },
      orderBy: { validUntil: 'asc' },
    });

    const rows = passes.map((p) => {
      const classroom = p.student.enrollments[0]?.classroom;
      const effective = p.status === 'ACTIVE' && p.validUntil.getTime() < now ? 'EXPIRED' : p.status;
      return {
        id: p.id,
        studentId: p.studentId,
        studentName: DeparturesService.studentName(p.student),
        classroom: classroom ? `${classroom.grade} "${classroom.section}" - ${classroom.level}` : 'Sin aula',
        authorizedPersonName: p.authorizedPersonName,
        authorizedPersonCi: p.authorizedPersonCi,
        relationship: p.relationship,
        validUntil: p.validUntil,
        status: effective as string,
        requestedBy: `${p.requestedByGuardian.lastNamePaterno || ''} ${p.requestedByGuardian.names}`.trim(),
        usedAt: p.usedAt,
        verifiedBy: p.verifiedBy?.fullName ?? null,
        notes: p.notes,
        createdAt: p.createdAt,
      };
    });

    const counts: Record<string, number> = { ACTIVE: 0, USED: 0, EXPIRED: 0, CANCELLED: 0 };
    for (const r of rows) counts[r.status] = (counts[r.status] || 0) + 1;
    const items = params.status ? rows.filter((r) => r.status === params.status) : rows;
    return { date: day, counts, items };
  }

  /** Dirección anula un pase vigente (p. ej. aviso telefónico del tutor) y avisa al tutor. */
  async cancelPassByStaff(passId: string, staffUserId: string, reason?: string) {
    const pass = await this.prisma.temporaryPickupPass.findUnique({
      where: { id: passId },
      include: {
        student: { select: { names: true } },
        requestedByGuardian: { select: { user: { select: { id: true } } } },
      },
    });
    if (!pass) throw new NotFoundException('Pase temporal no encontrado.');
    if (pass.status !== 'ACTIVE' || pass.validUntil.getTime() < Date.now()) {
      throw new BadRequestException('El pase ya no está vigente.');
    }

    const why = reason?.trim();
    await this.prisma.temporaryPickupPass.update({
      where: { id: passId },
      data: {
        status: 'CANCELLED',
        notes: [pass.notes, `Anulado por Dirección${why ? `: ${why}` : ''}`].filter(Boolean).join(' | ').slice(0, 300),
      },
    });

    const guardianUserId = pass.requestedByGuardian.user?.id;
    if (guardianUserId) {
      try {
        await this.notificationsService.createNotification(guardianUserId, {
          type: 'WARNING',
          title: `Pase temporal anulado: ${pass.student.names}`,
          message: `Dirección anuló el pase de ${pass.authorizedPersonName}${why ? ` (${why})` : ''}. Ya no podrá retirar al estudiante con ese QR.`,
          metadata: { type: 'TEMPORARY_PASS_CANCELLED', passId, cancelledBy: staffUserId },
        } as any);
      } catch (err) {
        this.logger.error('No se pudo avisar la anulación del pase', err);
      }
    }
    return { message: 'Pase anulado.', passId };
  }
}
