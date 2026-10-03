import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { IdentityService } from '../identity/identity.service';
import { FirebaseService } from '../firebase/firebase.service';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';
import * as QRCode from 'qrcode';
import { CreateTemporaryPassDto } from './dto/create-temporary-pass.dto';
import { RecordDepartureDto } from './dto/record-departure.dto';
import { RecordHallwayCheckDto } from './dto/record-hallway-check.dto';

@Injectable()
export class DeparturesService {
  private readonly logger = new Logger(DeparturesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly identityService: IdentityService,
    private readonly firebaseService: FirebaseService,
    private readonly configService: ConfigService,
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
        phone: pass.requestedByGuardian.phone,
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
      phone: sg.guardian.phone,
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
    try {
      crossNotifiedCount = await this.sendCrossNotification(student, dto, departure.timestamp);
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
    };
  }

  private async sendCrossNotification(
    student: any,
    dto: RecordDepartureDto,
    timestamp: Date,
  ): Promise<number> {
    const studentName = `${student.names}`;
    const timeFormatted = timestamp.toLocaleTimeString('es-BO', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });

    // Recolectamos tokens de todos los tutores
    const tokensToNotify: string[] = [];

    student.guardians.forEach((sg: any) => {
      const guardian = sg.guardian;
      const guardianFullName = `${guardian.lastNamePaterno || ''} ${guardian.names}`.trim().toLowerCase();
      const pickedUpLower = dto.pickedUpByName.trim().toLowerCase();

      // Si el retiro fue por tutor presencial y coincide con este tutor, omitimos (notificación cruzada hacia el OTRO)
      const isThePersonWhoPickedUp =
        dto.departureType === 'TUTOR_PICKUP' &&
        (guardianFullName.includes(pickedUpLower) || pickedUpLower.includes(guardianFullName));

      if (!isThePersonWhoPickedUp) {
        guardian.user?.sessions?.forEach((s: any) => {
          if (s.fcmToken) {
            tokensToNotify.push(s.fcmToken);
          }
        });
      }
    });

    if (tokensToNotify.length === 0) {
      this.logger.log(`No hay dispositivos registrados para la notificación cruzada de ${studentName}.`);
      return 0;
    }

    // Construcción del Mensaje Social de Seguridad
    let title = `🛡️ Retiro Escolar Seguro: ${studentName}`;
    let body = `${studentName} fue retirado(a) de la UECG por ${dto.pickedUpByName} (${dto.relationship}) a las ${timeFormatted}.`;

    if (dto.departureType === 'AUTONOMOUS') {
      title = `🚶 Salida Escolar Autónoma: ${studentName}`;
      body = `${studentName} registró su salida de la institución educativa a las ${timeFormatted}.`;
    } else if (dto.departureType === 'TEMPORARY_PASS') {
      title = `⚠️ Retiro por Pase Temporal: ${studentName}`;
      body = `${studentName} fue entregado(a) a ${dto.pickedUpByName} (Pase Autorizado) a las ${timeFormatted}.`;
    }

    await this.firebaseService.sendMulticastNotification(tokensToNotify, title, body, {
      type: 'STUDENT_DEPARTURE',
      studentId: student.id,
      timestamp: timestamp.toISOString(),
      departureType: dto.departureType,
    });

    this.logger.log(`Notificación cruzada de retiro enviada a ${tokensToNotify.length} dispositivos.`);
    return tokensToNotify.length;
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
  async toggleAutonomousDeparture(studentId: string, allows: boolean) {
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
    const page = params.page || 1;
    const limit = params.limit || 50;
    const skip = (page - 1) * limit;

    const where: any = {};

    if (params.date) {
      const start = new Date(params.date);
      start.setHours(0, 0, 0, 0);
      const end = new Date(params.date);
      end.setHours(23, 59, 59, 999);
      where.timestamp = { gte: start, lte: end };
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
}
