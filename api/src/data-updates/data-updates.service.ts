import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { JwtService } from '@nestjs/jwt';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { DataUpdatesBroadcastService } from './data-updates-broadcast.service';
import { DataUpdatesTransactionService } from './data-updates-transaction.service';
import { SubmitDataUpdateDto } from './dto/submit-data-update.dto';
import { Prisma } from '../../prisma/generated/client';
import { InstitutionConfigService } from '../institutions/institution-config.service';
import { EncryptionService } from '../common/services/encryption.service';
import {
  SECTION_ORDER,
  SECTION_TITLES,
  buildCurrentSnapshot,
  computeDiff,
  toStoredPatch,
  type DiffResult,
} from './data-updates.mapper';

@Injectable()
export class DataUpdatesService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private broadcastService: DataUpdatesBroadcastService,
    private transactionService: DataUpdatesTransactionService,
    private eventEmitter: EventEmitter2,
    private institutionConfig: InstitutionConfigService,
    private encryption: EncryptionService,
  ) {}

  /** Expediente completo que necesita el diff (estudiante + tutores + RUDE). */
  private readonly enrollmentForDiff = {
    student: { include: { guardians: { include: { guardian: true } } } },
    rudeRecord: true,
    academicYear: true,
    classroom: true,
  } as const;

  private diffAgainstCurrent(enrollment: any, proposed: unknown): DiffResult {
    const snapshot = buildCurrentSnapshot(
      enrollment.student,
      enrollment.rudeRecord,
      this.encryption,
    );
    return computeDiff(snapshot, proposed);
  }

  /** ¿Otro estudiante ya tiene ese C.I.? (evita el error de unicidad al fusionar) */
  private async findCiOwner(ci: string, studentId: string) {
    const hash = this.encryption.generateCiIndex(ci);
    if (!hash) return null;
    return this.prisma.student.findFirst({
      where: { ciHash: hash, id: { not: studentId } },
      select: { names: true, lastNamePaterno: true },
    });
  }

  private async validateCampaignAndLimits(enrollmentId: string) {
    const institution = await this.institutionConfig.getOrNull();

    if (!institution || !institution.enableDigitalRudeUpdates) {
      throw new BadRequestException(
        'El periodo de actualización digital se encuentra cerrado.',
      );
    }

    const enrollment = await this.prisma.enrollment.findUnique({
      where: { id: enrollmentId },
      include: {
        student: { include: { guardians: { include: { guardian: true } } } },
        rudeRecord: true,
        academicYear: true,
      },
    });

    if (!enrollment) throw new NotFoundException('Inscripción no encontrada.');

    if (enrollment.academicYear.status !== 'ACTIVE') {
      throw new BadRequestException(
        'No se permite actualizar datos de una gestión pasada.',
      );
    }

    if (enrollment.status === 'RETIRADO' || enrollment.status === 'TRASLADO') {
      throw new BadRequestException(
        'No se pueden actualizar datos de un estudiante inactivo.',
      );
    }

    if (enrollment.rudeUpdateCount >= institution.maxRudeUpdatesPerYear) {
      throw new BadRequestException(
        `Ha superado el límite de ${institution.maxRudeUpdatesPerYear} actualizaciones permitidas para este ciclo. Acuda a Secretaría.`,
      );
    }

    return enrollment;
  }

  async verifyTokenAndGetData(token: string) {
    let payload: {
      enrollmentId: string;
      purpose: string;
    };

    try {
      payload = await this.jwtService.verifyAsync(token);
    } catch {
      throw new UnauthorizedException('El enlace es inválido o ha expirado.');
    }

    if (payload.purpose !== 'RUDE_UPDATE') {
      throw new UnauthorizedException('Token de propósito inválido.');
    }

    const enrollment = await this.validateCampaignAndLimits(payload.enrollmentId);

    const pendingRequest = await this.prisma.dataUpdateRequest.findFirst({
      where: {
        enrollmentId: payload.enrollmentId,
        status: 'PENDING',
      },
    });

    if (pendingRequest) {
      throw new BadRequestException(
        'Sus datos ya fueron enviados y se encuentran en proceso de revisión por Secretaría.',
      );
    }

    // Datos ACTUALES, descifrados y en la misma forma que edita el formulario.
    const snapshot = buildCurrentSnapshot(
      enrollment.student,
      enrollment.rudeRecord,
      this.encryption,
    );

    return {
      message: 'Enlace verificado',
      data: {
        enrollmentId: enrollment.id,
        rudeCode: enrollment.student.rudeCode,
        student: {
          names: enrollment.student.names,
          lastNamePaterno: enrollment.student.lastNamePaterno,
        },
        formData: { ...snapshot.fields, guardians: snapshot.guardians },
      },
    };
  }

  async submitUpdate(
    token: string,
    proposedData: SubmitDataUpdateDto,
    metadata?: { ipAddress?: string; userAgent?: string },
  ) {
    let payload: {
      enrollmentId: string;
      purpose: string;
    };

    try {
      payload = await this.jwtService.verifyAsync(token);
    } catch {
      throw new UnauthorizedException('El enlace es inválido o expiró.');
    }

    if (payload.purpose !== 'RUDE_UPDATE') {
      throw new UnauthorizedException('Token de propósito inválido.');
    }

    const enrollment = await this.validateCampaignAndLimits(payload.enrollmentId);

    // El servidor decide qué cambió realmente (no confía en el cliente).
    const diff = this.diffAgainstCurrent(enrollment, proposedData);

    if (diff.errors.length > 0) {
      throw new BadRequestException(diff.errors[0]);
    }
    if (diff.total === 0) {
      throw new BadRequestException(
        'No modificaste ningún dato. Si la información ya está correcta, no necesitas enviar cambios.',
      );
    }
    if (diff.patch.ci) {
      const owner = await this.findCiOwner(diff.patch.ci, enrollment.studentId);
      if (owner) {
        throw new BadRequestException(
          'El C.I. ingresado ya está registrado en otro estudiante. Verifícalo o acude a Secretaría.',
        );
      }
    }

    // Se guarda SOLO lo modificado.
    const stored = toStoredPatch(diff) as unknown as Prisma.InputJsonValue;

    const existingPending = await this.prisma.dataUpdateRequest.findFirst({
      where: {
        enrollmentId: payload.enrollmentId,
        status: 'PENDING',
      },
    });

    if (existingPending) {
      await this.prisma.dataUpdateRequest.update({
        where: { id: existingPending.id },
        data: {
          proposedData: stored,
          ipAddress: metadata?.ipAddress,
          userAgent: metadata?.userAgent,
        },
      });

      return {
        message: 'Solicitud actualizada exitosamente.',
        requestId: existingPending.id,
        changesCount: diff.total,
      };
    }

    const requestRecord = await this.prisma.dataUpdateRequest.create({
      data: {
        enrollmentId: payload.enrollmentId,
        proposedData: stored,
        status: 'PENDING',
        ipAddress: metadata?.ipAddress,
        userAgent: metadata?.userAgent,
      },
    });

    const student = enrollment.student;
    const studentName = `${student.names} ${student.lastNamePaterno || ''}`.trim();

    this.eventEmitter.emit('data.update.submitted', {
      studentName,
      enrollmentId: payload.enrollmentId,
    });

    return {
      message: 'Formulario RUDE enviado a revisión.',
      requestId: requestRecord.id,
      changesCount: diff.total,
    };
  }

  /**
   * Detalle para el revisor: SOLO los campos que cambian respecto al
   * expediente actual (descifrado), agrupados por sección.
   */
  async getDiff(requestId: string) {
    const request = await this.prisma.dataUpdateRequest.findUnique({
      where: { id: requestId },
      include: { enrollment: { include: this.enrollmentForDiff } },
    });
    if (!request) throw new NotFoundException('Solicitud no encontrada.');

    const enrollment = request.enrollment;
    const student = enrollment.student;
    const diff = this.diffAgainstCurrent(enrollment, request.proposedData);

    // ¿Se puede aprobar? (mismas reglas que approveUpdate)
    let blockedReason: string | null = null;
    if (request.status !== 'PENDING') {
      blockedReason = 'Esta solicitud ya fue procesada.';
    } else if (enrollment.academicYear.status !== 'ACTIVE') {
      blockedReason = 'La gestión académica ya no está activa; no se pueden modificar sus datos.';
    } else if (enrollment.status === 'RETIRADO' || enrollment.status === 'TRASLADO') {
      blockedReason = 'El estudiante está retirado o trasladado. Archive la solicitud.';
    } else if (diff.total === 0) {
      blockedReason =
        'Ya no hay diferencias con el expediente actual (los datos coinciden). Archive la solicitud.';
    } else if (diff.patch.ci) {
      const owner = await this.findCiOwner(diff.patch.ci, student.id);
      if (owner) {
        blockedReason = `El C.I. propuesto ya pertenece a ${owner.names} ${owner.lastNamePaterno ?? ''}. Verifíquelo antes de aprobar.`.trim();
      }
    }

    const sections = SECTION_ORDER
      .map((key) => ({
        key,
        title: SECTION_TITLES[key],
        changes: diff.changes
          .filter((c) => c.section === key)
          .map(({ key: field, label, from, to }) => ({ key: field, label, from, to })),
      }))
      .filter((s) => s.changes.length > 0);

    return {
      id: request.id,
      status: request.status,
      createdAt: request.createdAt,
      rejectionReason: request.rejectionReason,
      student: {
        names: student.names,
        lastNamePaterno: student.lastNamePaterno,
        lastNameMaterno: student.lastNameMaterno,
        ci: student.ci ? this.encryption.decrypt(student.ci) : null,
        rudeCode: student.rudeCode,
      },
      classroom: enrollment.classroom
        ? {
            grade: enrollment.classroom.grade,
            section: enrollment.classroom.section,
            level: enrollment.classroom.level,
          }
        : null,
      totalChanges: diff.total,
      sections,
      guardians: diff.guardians.map((g) => ({
        kind: g.kind,
        name: g.name,
        relationship: g.relationship,
        ci: g.ci,
        changes: g.changes,
      })),
      canApprove: blockedReason === null,
      blockedReason,
    };
  }

  async approveUpdate(requestId: string, reviewerId?: string) {
    const request = await this.prisma.dataUpdateRequest.findUnique({
      where: { id: requestId },
      include: { enrollment: { include: this.enrollmentForDiff } },
    });

    if (!request || request.status !== 'PENDING') {
      throw new BadRequestException('Solicitud inválida o ya procesada.');
    }

    const enrollment = request.enrollment;

    if (enrollment.academicYear.status !== 'ACTIVE') {
      throw new BadRequestException(
        'La gestión académica ya no está activa; no se pueden modificar sus datos.',
      );
    }
    if (enrollment.status === 'RETIRADO' || enrollment.status === 'TRASLADO') {
      throw new BadRequestException(
        'El estudiante está retirado o trasladado. Archive la solicitud.',
      );
    }

    // Se recalcula contra el expediente de HOY: si Secretaría ya corrigió algo
    // a mano, esos campos dejan de ser cambios.
    const diff = this.diffAgainstCurrent(enrollment, request.proposedData);
    if (diff.total === 0) {
      throw new BadRequestException(
        'La solicitud ya no contiene cambios respecto al expediente actual. Archívela.',
      );
    }
    if (diff.patch.ci) {
      const owner = await this.findCiOwner(diff.patch.ci, enrollment.studentId);
      if (owner) {
        throw new BadRequestException(
          'El C.I. propuesto ya pertenece a otro estudiante. Verifíquelo antes de aprobar.',
        );
      }
    }

    await this.transactionService.executeApprovalTransaction(
      requestId,
      enrollment.studentId,
      request.enrollmentId,
      { patch: diff.patch, guardians: diff.guardians, changes: diff.changes },
      reviewerId,
    );

    this.eventEmitter.emit('data.update.approved', {
      enrollmentId: request.enrollmentId,
      studentId: enrollment.studentId,
      studentName: enrollment.student.names,
    });

    return {
      message: 'Expediente fusionado exitosamente.',
      status: 'APPROVED',
      appliedChanges: diff.total,
    };
  }

  async rejectUpdate(requestId: string, reason: string, reviewerId?: string) {
    const request = await this.prisma.dataUpdateRequest.findUnique({
      where: { id: requestId },
      include: { enrollment: true },
    });

    if (!request || request.status !== 'PENDING') {
      throw new NotFoundException('Solicitud no encontrada o ya procesada.');
    }

    await this.prisma.dataUpdateRequest.update({
      where: { id: requestId },
      data: {
        status: 'REJECTED',
        reviewedAt: new Date(),
        reviewedById: reviewerId || null,
        rejectionReason: reason,
      },
    });

    this.eventEmitter.emit('data.update.rejected', {
      studentId: request.enrollment.studentId,
      reason: reason,
    });

    return { message: 'Solicitud rechazada correctamente.' };
  }

  async markPhysicalDelivery(enrollmentId: string) {
    const institution = await this.institutionConfig.getOrNull();
    const maxUpdates = institution?.maxRudeUpdatesPerYear || 2;

    await this.prisma.enrollment.update({
      where: { id: enrollmentId },
      data: { rudeUpdateCount: maxUpdates + 1 },
    });

    return { message: 'Entrega física registrada.' };
  }

  /**
   * Los envíos (enlace, push o WhatsApp) solo salen con la campaña abierta:
   * con el interruptor apagado el tutor recibiría un enlace que no abre.
   */
  private async assertCampaignOpen() {
    const institution = await this.institutionConfig.getOrNull();
    if (!institution?.enableDigitalRudeUpdates) {
      throw new BadRequestException(
        'La campaña de actualización RUDE está cerrada. Actívala en Configuración para enviar enlaces o avisos.',
      );
    }
  }

  // Delegaciones al servicio de difusión
  async generateUpdateToken(id: string) {
    await this.assertCampaignOpen();
    // No se firma un enlace para una inscripción que no existe (el enlace saldría «válido» igual).
    const exists = await this.prisma.enrollment.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!exists) throw new NotFoundException('Inscripción no encontrada.');
    return this.broadcastService.generateUpdateToken(id);
  }
  async broadcastUpdateCampaign(id: string) {
    await this.assertCampaignOpen();
    return this.broadcastService.broadcastUpdateCampaign(id);
  }
  async broadcastToClassroom(id: string) {
    await this.assertCampaignOpen();
    return this.broadcastService.broadcastToClassroom(id);
  }
  async broadcastToAll() {
    await this.assertCampaignOpen();
    return this.broadcastService.broadcastToAll();
  }
  async previewClassroomBroadcast(id: string) {
    return this.broadcastService.previewClassroomBroadcast(id);
  }
  /** Contadores del tablero: aprobados hoy (hora de Bolivia) y expedientes que requieren trámite físico. */
  async getStats() {
    const institution = await this.institutionConfig.getOrNull();
    const maxUpdates = institution?.maxRudeUpdatesPerYear || 2;

    // Inicio del día en Bolivia (UTC-4), expresado en UTC.
    const offsetMs = 4 * 60 * 60 * 1000;
    const nowBo = new Date(Date.now() - offsetMs);
    const startOfDay = new Date(
      Date.UTC(nowBo.getUTCFullYear(), nowBo.getUTCMonth(), nowBo.getUTCDate()) +
        offsetMs,
    );

    const [approvedToday, requirePhysical] = await Promise.all([
      this.prisma.dataUpdateRequest.count({
        where: { status: 'APPROVED', reviewedAt: { gte: startOfDay } },
      }),
      this.prisma.enrollment.count({
        where: {
          rudeUpdateCount: { gt: maxUpdates },
          academicYear: { status: 'ACTIVE' },
        },
      }),
    ]);

    return { approvedToday, requirePhysical };
  }

  async getPendingRequests() {
    const requests = await this.prisma.dataUpdateRequest.findMany({
      where: {
        status: 'PENDING',
        enrollment: { academicYear: { status: 'ACTIVE' } },
      },
      include: { enrollment: { include: this.enrollmentForDiff } },
      orderBy: {
        createdAt: 'desc',
      },
    });

    return requests.map((r) => ({
      ...this.toListItem(r),
      changesCount: this.diffAgainstCurrent(r.enrollment, r.proposedData).total,
    }));
  }

  /** Aprobadas de la gestión activa, la más reciente primero. */
  async getApprovedRequests() {
    const requests = await this.prisma.dataUpdateRequest.findMany({
      where: {
        status: 'APPROVED',
        enrollment: { academicYear: { status: 'ACTIVE' } },
      },
      include: { enrollment: { include: { student: true, classroom: true } } },
      orderBy: { reviewedAt: 'desc' },
      take: 500,
    });
    return requests.map((r) => ({ ...this.toListItem(r), reviewedAt: r.reviewedAt }));
  }

  /** Fila de la bandeja: se descifra el C.I. y no se expone el hash ni los datos de tutores. */
  private toListItem<C>(r: {
    id: string;
    createdAt: Date;
    enrollmentId: string;
    status: string;
    enrollment: {
      id: string;
      receivedDocuments: unknown;
      classroom: C;
      student: {
        id: string;
        names: string;
        lastNamePaterno: string | null;
        lastNameMaterno: string | null;
        rudeCode: string | null;
        ci: string | null;
      };
    };
  }) {
    const { student, classroom } = r.enrollment;
    return {
      id: r.id,
      createdAt: r.createdAt,
      enrollmentId: r.enrollmentId,
      status: r.status,
      hasPhysicalFolder:
        (r.enrollment.receivedDocuments as Record<string, boolean> | null)?.physicalFolder === true,
      enrollment: {
        id: r.enrollment.id,
        classroom,
        student: {
          id: student.id,
          names: student.names,
          lastNamePaterno: student.lastNamePaterno,
          lastNameMaterno: student.lastNameMaterno,
          rudeCode: student.rudeCode,
          ci: student.ci ? this.encryption.decrypt(student.ci) : null,
        },
      },
    };
  }
}
