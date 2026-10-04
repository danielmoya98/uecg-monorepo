import {
  Injectable,
  NotFoundException,
  BadRequestException,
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

@Injectable()
export class DisciplineService {
  private readonly logger = new Logger(DisciplineService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly firebaseService: FirebaseService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  // ==========================================
  // 1. KÁRDEX DISCIPLINARIO
  // ==========================================

  async createDisciplinaryRecord(
    dto: CreateDisciplinaryRecordDto,
    reportedById: string,
  ) {
    const student = await this.prisma.student.findUnique({
      where: { id: dto.studentId },
    });
    if (!student) {
      throw new NotFoundException('Estudiante no encontrado');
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

  async getDisciplinaryRecords(query: {
    studentId?: string;
    academicYearId?: string;
    faultType?: DisciplinaryFaultType;
    page?: number;
    limit?: number;
  }) {
    const page = query.page || 1;
    const limit = query.limit || 50;
    const skip = (page - 1) * limit;

    const where: any = {};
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
  ) {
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

    // Despacho de Notificación Push a los Padres
    const fcmTokens = new Set<string>();
    student.guardians.forEach((sg) => {
      // Si la citación es a un tutor específico, sólo notificar a él; sino, a todos
      if (!dto.guardianId || dto.guardianId === sg.guardianId) {
        sg.guardian.user?.sessions.forEach((s) => {
          if (s.fcmToken) fcmTokens.add(s.fcmToken);
        });
      }
    });

    const tokensArray = Array.from(fcmTokens);
    if (tokensArray.length > 0) {
      const scheduledDateObj = new Date(dto.scheduledDate);
      const dateStr = scheduledDateObj.toLocaleDateString('es-BO', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
      const timeStr = scheduledDateObj.toLocaleTimeString('es-BO', {
        hour: '2-digit',
        minute: '2-digit',
      });

      const pushTitle = '🚨 Citación de Regencia - UECG';
      const pushBody = `Se cita con carácter obligatorio al tutor de ${student.names} para el ${dateStr} a las ${timeStr}. Motivo: ${dto.title}. Toque para confirmar asistencia.`;

      try {
        await this.firebaseService.sendMulticastNotification(
          tokensArray,
          pushTitle,
          pushBody,
          {
            type: 'PARENT_CITATION',
            citationId: citation.id,
            studentId: student.id,
          },
        );

        // Actualizamos estado a NOTIFIED
        await this.prisma.parentCitation.update({
          where: { id: citation.id },
          data: { status: 'NOTIFIED' },
        });
      } catch (err) {
        this.logger.error('Error al enviar Push de citación:', err);
      }
    }

    return citation;
  }

  async getCitations(query: {
    studentId?: string;
    guardianId?: string;
    status?: CitationStatus;
    page?: number;
    limit?: number;
  }) {
    const page = query.page || 1;
    const limit = query.limit || 50;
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
        status: 'ATTENDED',
        attendanceMinutes: dto.attendanceMinutes,
        attendedAt: new Date(),
      },
    });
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
