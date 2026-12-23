import { SystemNotificationsService } from '../system-notifications/system-notifications.service';
import { EncryptionService } from '../common/services/encryption.service';
import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { FirebaseService } from '../firebase/firebase.service';
import { CreateDisciplinaryRecordDto } from './dto/create-disciplinary-record.dto';
import { CreateParentCitationDto } from './dto/create-parent-citation.dto';
import { ConfirmCitationDto } from './dto/confirm-citation.dto';
import { ResolveCitationDto } from './dto/resolve-citation.dto';
import {
  CitationStatus,
  DisciplinaryFaultType,
} from '../../prisma/generated/client';

import { EventEmitter2 } from '@nestjs/event-emitter';
import { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { SystemPermissions } from '../auth/constants/permissions.constant';
import {
  isGuardianOfStudent,
  isOwnStudent,
} from '../common/helpers/student-access.helper';

/** Día de calendario en Bolivia (America/La_Paz) como "YYYY-MM-DD". */
const boliviaDayIso = (d: Date) =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/La_Paz',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);

/**
 * ¿El incidente cae en un día posterior a hoy (en Bolivia)? Se compara el día y
 * no el instante: la web manda el día elegido a las 12:00 y la app el instante
 * en UTC, y ambos son válidos para "hoy".
 */
function isFutureIncident(value: string): boolean {
  const day = /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : boliviaDayIso(new Date(value));
  return day > boliviaDayIso(new Date());
}

@Injectable()
export class DisciplineService {
  private readonly logger = new Logger(DisciplineService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly firebaseService: FirebaseService,
    private readonly eventEmitter: EventEmitter2,
    private readonly encryption: EncryptionService,
    private readonly notificationsService: SystemNotificationsService,
  ) {}

  // ==========================================
  // 1. KÁRDEX DISCIPLINARIO
  // ==========================================

  async createDisciplinaryRecord(
    dto: CreateDisciplinaryRecordDto,
    reportedById: string,
    actor?: AuthenticatedUser,
  ) {
    // Una falta se registra sobre algo que ya ocurrió.
    if (dto.incidentDate && isFutureIncident(dto.incidentDate)) {
      throw new BadRequestException('La fecha del incidente no puede ser futura.');
    }
    const student = await this.prisma.student.findUnique({
      where: { id: dto.studentId },
    });
    if (!student) {
      throw new NotFoundException('Estudiante no encontrado');
    }

    // Quien no gestiona disciplina (docente) solo reporta a estudiantes de sus
    // cursos y no define sanciones: eso lo decide Regencia/Dirección.
    const perms = actor?.permissions ?? [];
    const canManage =
      !actor ||
      perms.includes(SystemPermissions.MANAGE_ALL) ||
      perms.includes(SystemPermissions.MANAGE_ALL_DISCIPLINE);
    if (!canManage) {
      const teaches = await this.prisma.enrollment.findFirst({
        where: {
          studentId: dto.studentId,
          status: 'INSCRITO',
          classroom: {
            academicYear: { status: 'ACTIVE' },
            subjectAssignments: { some: { teacherId: reportedById } },
          },
        },
        select: { id: true },
      });
      if (!teaches) {
        throw new ForbiddenException(
          'Solo puedes reportar a estudiantes de los cursos donde dictas clases.',
        );
      }
      dto = { ...dto, sanction: undefined, sanctionStatus: undefined };
    }

    const academicYear = await this.prisma.academicYear.findUnique({
      where: { id: dto.academicYearId },
    });
    if (!academicYear) {
      throw new NotFoundException('Gestión académica no encontrada');
    }

    const record = await this.prisma.disciplinaryRecord.create({
      data: {
        studentId: dto.studentId,
        reportedById,
        academicYearId: dto.academicYearId,
        faultType: dto.faultType,
        title: dto.title,
        description: dto.description,
        location: dto.location,
        incidentDate: dto.incidentDate ? new Date(dto.incidentDate) : new Date(),
        sanction: dto.sanction,
        sanctionStatus: dto.sanctionStatus || 'ACTIVE',
        witnesses: dto.witnesses,
      },
      include: {
        student: {
          select: {
            id: true,
            names: true,
            lastNamePaterno: true,
            lastNameMaterno: true,
            rudeCode: true,
          },
        },
        reportedBy: {
          select: {
            id: true,
            fullName: true,
            email: true,
          },
        },
      },
    });

    this.logger.log(
      `Registro disciplinario (${dto.faultType}) asentado para ${student.names} por ${reportedById}`,
    );

    this.eventEmitter.emit('discipline.incident.created', {
      studentName: `${student.names} ${student.lastNamePaterno || ''}`.trim(),
      faultType: dto.faultType,
    });

    return record;
  }

  /**
   * Personal con permisos de gestión (regencia, dirección, secretaría, admin)
   * consulta libremente. Estudiantes y tutores solo ven lo suyo.
   */
  private async assertCanReadStudentRecords(
    user: AuthenticatedUser,
    studentId?: string,
  ): Promise<{ teacherId?: string }> {
    const perms = user.permissions ?? [];
    const isStaff = [
      SystemPermissions.MANAGE_ALL,
      SystemPermissions.READ_ALL_DISCIPLINE,
      SystemPermissions.MANAGE_ALL_DISCIPLINE,
      SystemPermissions.READ_ALL_STUDENT,
      SystemPermissions.READ_ALL_ATTENDANCE,
    ].some((p) => perms.includes(p));
    if (isStaff) return {};

    const isFamilyRole =
      perms.includes(SystemPermissions.READ_OWN_GUARDIAN) ||
      perms.includes(SystemPermissions.READ_OWN_GRADE);
    if (isFamilyRole) {
      if (
        studentId &&
        ((await isOwnStudent(this.prisma, user.userId, studentId)) ||
          (await isGuardianOfStudent(this.prisma, user.userId, studentId)))
      ) {
        return {};
      }
      throw new ForbiddenException('No tienes permiso para consultar el kárdex de este estudiante.');
    }

    // Docente: solo estudiantes de los cursos donde dicta clases.
    if (perms.includes(SystemPermissions.CREATE_OWN_ATTENDANCE)) {
      return { teacherId: user.userId };
    }

    // Otros roles (p. ej. PORTERO) no consultan el kárdex.
    throw new ForbiddenException('No tienes permiso para consultar el kárdex disciplinario.');
  }

  async getDisciplinaryRecords(
    query: {
      studentId?: string;
      academicYearId?: string;
      faultType?: DisciplinaryFaultType;
      page?: number;
      limit?: number;
    },
    user?: AuthenticatedUser,
  ) {
    const scope = user ? await this.assertCanReadStudentRecords(user, query.studentId) : {};
    const page = Math.max(1, query.page || 1);
    const limit = Math.min(Math.max(1, query.limit || 50), 200);
    const skip = (page - 1) * limit;

    const where: any = {};
    if (scope.teacherId) {
      where.student = {
        enrollments: {
          some: {
            academicYear: { status: 'ACTIVE' },
            classroom: { subjectAssignments: { some: { teacherId: scope.teacherId } } },
          },
        },
      };
    }
    if (query.studentId) where.studentId = query.studentId;
    if (query.academicYearId) where.academicYearId = query.academicYearId;
    if (query.faultType) where.faultType = query.faultType;

    const [items, total] = await Promise.all([
      this.prisma.disciplinaryRecord.findMany({
        where,
        skip,
        take: limit,
        orderBy: { incidentDate: 'desc' },
        include: {
          student: {
            select: {
              id: true,
              names: true,
              lastNamePaterno: true,
              lastNameMaterno: true,
              rudeCode: true,
              enrollments: {
                where: { status: 'INSCRITO' },
                include: { classroom: true },
                take: 1,
              },
            },
          },
          reportedBy: {
            select: {
              id: true,
              fullName: true,
            },
          },
          citations: {
            select: {
              id: true,
              citationNumber: true,
              status: true,
              scheduledDate: true,
            },
          },
        },
      }),
      this.prisma.disciplinaryRecord.count({ where }),
    ]);

    return {
      items,
      total,
      page,
      limit,
      pages: Math.ceil(total / limit),
    };
  }

  // ==========================================
  // 2. CITACIONES DIGITALES A PADRES
  // ==========================================

  async createParentCitation(
    dto: CreateParentCitationDto,
    issuedById: string,
    /** Guarda el adjunto solo cuando la citación ya es válida. */
    saveDocument?: () => Promise<{ id: string }>,
  ) {
    // Se cita a los padres para una fecha por venir, no para una ya pasada.
    const scheduled = new Date(dto.scheduledDate);
    if (Number.isNaN(scheduled.getTime()) || scheduled.getTime() <= Date.now()) {
      throw new BadRequestException('La citación debe programarse para una fecha y hora futuras.');
    }
    const student = await this.prisma.student.findUnique({
      where: { id: dto.studentId },
      include: {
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
    if (dto.disciplinaryRecordId) {
      await this.assertRecordCanBeCited(dto.disciplinaryRecordId, dto.studentId);
    }

    const document = await saveDocument?.();

    // Generar correlativo oficial CIT-YYYY-0001
    const year = new Date().getFullYear();
    const count = await this.prisma.parentCitation.count();
    const citationNumber = `CIT-${year}-${String(count + 1).padStart(4, '0')}`;

    const citation = await this.prisma.parentCitation.create({
      data: {
        citationNumber,
        studentId: dto.studentId,
        guardianId: dto.guardianId,
        issuedById,
        disciplinaryRecordId: dto.disciplinaryRecordId,
        reason: dto.reason,
        title: dto.title,
        description: dto.description,
        scheduledDate: new Date(dto.scheduledDate),
        location: dto.location || 'Regencia / Inspectoría General',
        status: 'PENDING',
        documentFileId: document?.id,
      },
      include: {
        student: {
          select: {
            id: true,
            names: true,
            lastNamePaterno: true,
            lastNameMaterno: true,
            rudeCode: true,
          },
        },
        issuedBy: {
          select: {
            id: true,
            fullName: true,
          },
        },
      },
    });

    // Aviso a los tutores: bandeja de la app (siempre) + push (si tienen dispositivo).
    const fcmTokens = new Set<string>();
    const guardianUserIds = new Set<string>();
    student.guardians.forEach((sg) => {
      // Si la citación es a un tutor específico, sólo notificar a él; sino, a todos
      if (!dto.guardianId || dto.guardianId === sg.guardianId) {
        if (sg.guardian.user?.id) guardianUserIds.add(sg.guardian.user.id);
        sg.guardian.user?.sessions.forEach((s) => {
          if (s.fcmToken) fcmTokens.add(s.fcmToken);
        });
      }
    });

    // Hora de Bolivia: el servidor corre en UTC.
    const scheduledDateObj = new Date(dto.scheduledDate);
    const dateStr = scheduledDateObj.toLocaleDateString('es-BO', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      timeZone: 'America/La_Paz',
    });
    const timeStr = scheduledDateObj.toLocaleTimeString('es-BO', {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'America/La_Paz',
    });
    const title = '🚨 Citación de Dirección - UECG';
    const body = `Se cita con carácter obligatorio al tutor de ${student.names} para el ${dateStr} a las ${timeStr}. Motivo: ${dto.title}. Toque para confirmar asistencia.`;

    let delivered = false;
    const inApp = await Promise.allSettled(
      Array.from(guardianUserIds).map((userId) =>
        this.notificationsService.createNotification(userId, {
          type: 'ACTION_REQUIRED',
          title,
          message: body,
          metadata: { type: 'PARENT_CITATION', citationId: citation.id, studentId: student.id },
        } as any, { push: false }),
      ),
    );
    delivered = inApp.some((r) => r.status === 'fulfilled');

    const tokensArray = Array.from(fcmTokens);
    if (tokensArray.length > 0) {
      try {
        await this.firebaseService.sendMulticastNotification(tokensArray, title, body, {
          type: 'PARENT_CITATION',
          citationId: citation.id,
          studentId: student.id,
        });
        delivered = true;
      } catch (err) {
        this.logger.error('Error al enviar Push de citación:', err);
      }
    }

    if (delivered) {
      await this.prisma.parentCitation.update({
        where: { id: citation.id },
        data: { status: 'NOTIFIED' },
      });
      citation.status = 'NOTIFIED' as typeof citation.status;
    }

    return citation;
  }

  /** Solo se cita por una falta vigente y del mismo estudiante (DECISIONES_UX §5.2). */
  private async assertRecordCanBeCited(recordId: string, studentId: string) {
    const record = await this.prisma.disciplinaryRecord.findUnique({
      where: { id: recordId },
      select: { studentId: true, sanctionStatus: true },
    });
    if (!record) throw new NotFoundException('Registro disciplinario no encontrado');
    if (record.studentId !== studentId) {
      throw new BadRequestException('La falta no pertenece al estudiante citado.');
    }
    if (record.sanctionStatus !== 'ACTIVE') {
      const state = record.sanctionStatus === 'FULFILLED' ? 'cumplida' : 'anulada';
      throw new BadRequestException(
        `La falta ya está ${state}: no se puede citar al tutor por ella. Emite una citación general.`,
      );
    }
  }

  async getCitations(query: {
    studentId?: string;
    guardianId?: string;
    status?: CitationStatus;
    page?: number;
    limit?: number;
  }) {
    const page = query.page || 1;
    const limit = Math.min(Math.max(1, Number(query.limit) || 50), 200);
    const skip = (page - 1) * limit;

    const where: any = {};
    if (query.studentId) where.studentId = query.studentId;
    if (query.guardianId) where.guardianId = query.guardianId;
    if (query.status) where.status = query.status;

    const [items, total] = await Promise.all([
      this.prisma.parentCitation.findMany({
        where,
        skip,
        take: limit,
        orderBy: { scheduledDate: 'desc' },
        include: {
          student: {
            select: {
              id: true,
              names: true,
              lastNamePaterno: true,
              lastNameMaterno: true,
              rudeCode: true,
              enrollments: {
                where: { status: 'INSCRITO' },
                include: { classroom: true },
                take: 1,
              },
            },
          },
          guardian: {
            select: {
              id: true,
              names: true,
              lastNamePaterno: true,
              phone: true,
            },
          },
          issuedBy: {
            select: {
              id: true,
              fullName: true,
            },
          },
          disciplinaryRecord: {
            select: {
              id: true,
              faultType: true,
              title: true,
            },
          },
        },
      }),
      this.prisma.parentCitation.count({ where }),
    ]);

    // El teléfono del tutor está cifrado en BD: se entrega legible a Dirección.
    for (const c of items as Array<{ guardian?: { phone?: string | null } | null }>) {
      if (c.guardian?.phone) c.guardian.phone = this.encryption.decrypt(c.guardian.phone);
    }

    return {
      items,
      total,
      page,
      limit,
      pages: Math.ceil(total / limit),
    };
  }

  // ==========================================
  // 3. ACUSE Y RESOLUCIÓN
  // ==========================================

  async confirmCitationByParent(
    citationId: string,
    dto: ConfirmCitationDto,
    guardianUserId: string,
  ) {
    const user = await this.prisma.user.findUnique({
      where: { id: guardianUserId },
      include: { guardian: true },
    });

    if (!user || !user.guardian) {
      throw new BadRequestException('El usuario no tiene perfil de tutor vinculado');
    }

    const citation = await this.prisma.parentCitation.findUnique({
      where: { id: citationId },
      include: { student: { include: { guardians: true } } },
    });

    if (!citation) {
      throw new NotFoundException('Citación no encontrada');
    }

    const isGuardianOfStudent = citation.student.guardians.some(
      (g) => g.guardianId === user.guardian!.id,
    );

    if (!isGuardianOfStudent) {
      throw new BadRequestException('No está facultado para confirmar esta citación');
    }

    return this.prisma.parentCitation.update({
      where: { id: citationId },
      data: {
        status: 'CONFIRMED_BY_PARENT',
        parentConfirmedAt: new Date(),
        parentResponseNotes: dto.responseNotes,
        guardianId: user.guardian.id, // Si estaba nulo, se vincula al tutor que confirmó
      },
    });
  }

  async resolveCitation(
    citationId: string,
    dto: ResolveCitationDto,
  ) {
    const citation = await this.prisma.parentCitation.findUnique({
      where: { id: citationId },
    });

    if (!citation) {
      throw new NotFoundException('Citación no encontrada');
    }

    return this.prisma.parentCitation.update({
      where: { id: citationId },
      data: {
        status: dto.status ?? 'ATTENDED',
        attendanceMinutes: dto.attendanceMinutes,
        attendedAt: dto.status === 'CANCELLED' ? null : new Date(),
      },
    });
  }

  /** Cambia el estado de cumplimiento de una sanción (solo Dirección / Regencia). */
  async updateSanctionStatus(
    recordId: string,
    sanctionStatus: 'ACTIVE' | 'FULFILLED' | 'CANCELLED',
    user: { permissions?: string[] },
  ) {
    // Solo quien gestiona disciplina (no cualquier permiso `manage:all:*`).
    const allowed: string[] = [SystemPermissions.MANAGE_ALL_DISCIPLINE, SystemPermissions.MANAGE_ALL];
    const perms = user.permissions ?? [];
    if (!perms.some((p) => allowed.includes(p))) {
      throw new ForbiddenException('No tienes permiso para modificar sanciones.');
    }
    if (!['ACTIVE', 'FULFILLED', 'CANCELLED'].includes(sanctionStatus)) {
      throw new BadRequestException('Estado de sanción inválido.');
    }
    const record = await this.prisma.disciplinaryRecord.findUnique({
      where: { id: recordId },
    });
    if (!record) throw new NotFoundException('Registro disciplinario no encontrado');
    return this.prisma.disciplinaryRecord.update({
      where: { id: recordId },
      data: { sanctionStatus },
    });
  }

  // ==========================================
  // 🎒 KÁRDEX DISCIPLINARIO PROPIO (APP MÓVIL - ESTUDIANTE)
  // ==========================================
  async getMyDisciplinaryRecords(userId: string) {
    const student = await this.prisma.student.findFirst({
      where: { user: { id: userId } },
      select: { id: true },
    });
    if (!student) {
      throw new NotFoundException(
        'No se encontró un registro de estudiante vinculado a tu usuario.',
      );
    }

    return this.getDisciplinaryRecordsForStudent(student.id);
  }

  /**
   * Núcleo reutilizable: kárdex disciplinario de un estudiante.
   * El llamador verifica que el solicitante pueda verlo (estudiante o tutor vinculado).
   */
  async getDisciplinaryRecordsForStudent(studentId: string) {
    const records = await this.prisma.disciplinaryRecord.findMany({
      where: { studentId: studentId },
      orderBy: { incidentDate: 'desc' },
      take: 100,
      select: {
        id: true,
        faultType: true,
        title: true,
        description: true,
        location: true,
        incidentDate: true,
        sanction: true,
        sanctionStatus: true,
        academicYear: { select: { name: true } },
      },
    });

    return {
      totals: {
        total: records.length,
        leve: records.filter((r) => r.faultType === 'LEVE').length,
        grave: records.filter((r) => r.faultType === 'GRAVE').length,
        muyGrave: records.filter((r) => r.faultType === 'MUY_GRAVE').length,
        activeSanctions: records.filter((r) => r.sanctionStatus === 'ACTIVE')
          .length,
      },
      records,
    };
  }

  /** Adjunto de una citación: lo ve Dirección, Regencia y cada tutor del estudiante. */
  async citationDocumentId(id: string, user: { userId: string; permissions?: string[] }) {
    const staff = [
      SystemPermissions.MANAGE_ALL,
      SystemPermissions.MANAGE_ALL_DISCIPLINE,
      SystemPermissions.READ_ALL_DISCIPLINE,
    ].some((p) => user.permissions?.includes(p));
    const citation = await this.prisma.parentCitation.findFirst({
      where: {
        id,
        ...(!staff && { student: { guardians: { some: { guardian: { user: { id: user.userId } } } } } }),
      },
      select: { documentFileId: true },
    });
    return citation?.documentFileId;
  }

  async getMyParentCitations(guardianUserId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: guardianUserId },
      include: {
        guardian: {
          include: {
            students: {
              select: { studentId: true },
            },
          },
        },
      },
    });

    if (!user || !user.guardian) {
      return [];
    }

    const studentIds = user.guardian.students.map((s) => s.studentId);

    return this.prisma.parentCitation.findMany({
      where: {
        studentId: { in: studentIds },
      },
      orderBy: { scheduledDate: 'desc' },
      include: {
        student: {
          select: {
            id: true,
            names: true,
            lastNamePaterno: true,
            lastNameMaterno: true,
          },
        },
        issuedBy: {
          select: {
            id: true,
            fullName: true,
          },
        },
        disciplinaryRecord: true,
      },
    });
  }
}
