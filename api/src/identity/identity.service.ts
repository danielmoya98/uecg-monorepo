import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { InjectQueue } from '@nestjs/bullmq';
import { ConfigService } from '@nestjs/config';
import { Queue } from 'bullmq';
import * as crypto from 'crypto';
import * as QRCode from 'qrcode';
import type { Response } from 'express';
import { EncryptionService } from '../common/services/encryption.service';
import { sendExportZip, CARNETS_ZIP_PREFIX } from '../common/helpers/export-file';
import { CarnetIssueReason } from '../../prisma/generated/client';

/** Inscripciones con las que el carnet sigue siendo válido en la gestión activa. */
export const CARNET_VALID_ENROLLMENT_STATUSES = ['INSCRITO', 'OBSERVADO'] as const;

/** Estado del carnet tal como lo ven el panel y la app. */
export type CarnetStatus = 'ACTIVE' | 'REVOKED' | 'NOT_ISSUED' | 'NOT_ENROLLED';

export type CarnetReissueReason = 'PERDIDA' | 'DETERIORO';

interface IssueOptions {
  userId?: string | null;
  note?: string | null;
}

const QR_OPTIONS = {
  errorCorrectionLevel: 'H' as const,
  margin: 1,
  color: { dark: '#000000', light: '#FFFFFF' },
};

@Injectable()
export class IdentityService {
  constructor(
    private prisma: PrismaService,
    private configService: ConfigService,
    private encryption: EncryptionService,
    @InjectQueue('identity-queue') private exportQueue: Queue,
  ) {}

  private getSecretKey(): string {
    const secret = this.configService.get<string>('QR_SECRET');
    if (!secret) {
      if (process.env.NODE_ENV === 'production') {
        throw new InternalServerErrorException(
          'Falta configurar la variable de entorno QR_SECRET en producción.',
        );
      }
      return 'dev_qr_secret_key_fallback_uecg';
    }
    return secret;
  }

  generateSignedToken(studentId: string, version: number): string {
    const payload = `${studentId}:${version}`;
    const hash = crypto
      .createHmac('sha256', this.getSecretKey())
      .update(payload)
      .digest('hex')
      .slice(0, 10);
    return `${payload}:${hash}`;
  }

  private async toQrDataUrl(token: string): Promise<string> {
    try {
      return await QRCode.toDataURL(token, QR_OPTIONS);
    } catch {
      throw new InternalServerErrorException('No se pudo dibujar el código QR del carnet.');
    }
  }

  /** Un carnet inactivo con versión > 1 o con una anulación registrada fue anulado (no "pendiente"). */
  private resolveStatus(
    student: { hasActiveQr: boolean; qrTokenVersion: number },
    lastReason?: CarnetIssueReason | null,
  ): Exclude<CarnetStatus, 'NOT_ENROLLED'> {
    if (student.hasActiveQr) return 'ACTIVE';
    if (lastReason === 'REVOCACION' || student.qrTokenVersion > 1) return 'REVOKED';
    return 'NOT_ISSUED';
  }

  private async loadHistory(studentId: string, take = 15) {
    const rows = await this.prisma.carnetIssue.findMany({
      where: { studentId },
      orderBy: { createdAt: 'desc' },
      take,
      select: {
        id: true,
        version: true,
        reason: true,
        note: true,
        createdAt: true,
        issuedBy: { select: { fullName: true, email: true } },
      },
    });
    return rows.map((r) => {
      return {
        id: r.id,
        version: r.version,
        reason: r.reason,
        note: r.note,
        createdAt: r.createdAt,
        issuedBy: r.issuedBy?.fullName || r.issuedBy?.email || null,
      };
    });
  }

  async getStudentQR(studentId: string) {
    const student = await this.prisma.student.findUnique({
      where: { id: studentId },
      select: { id: true, ci: true, hasActiveQr: true, qrTokenVersion: true },
    });
    if (!student) throw new NotFoundException('Estudiante no encontrado');

    const history = await this.loadHistory(student.id);
    const status = this.resolveStatus(student, history[0]?.reason);
    const qr = student.hasActiveQr
      ? await this.toQrDataUrl(this.generateSignedToken(student.id, student.qrTokenVersion))
      : null;

    return {
      isActive: student.hasActiveQr,
      status,
      qr,
      version: student.qrTokenVersion,
      // El CI se guarda cifrado: el carnet impreso debe mostrarlo legible.
      ci: this.encryption.decrypt(student.ci),
      issuesCount: history.filter((h) => h.reason !== 'REVOCACION').length,
      history,
    };
  }

  /**
   * Carnet digital del propio estudiante (app móvil).
   * Devuelve el token firmado para que la app dibuje el QR localmente.
   */
  async getMyCard(userId: string) {
    const student = await this.prisma.student.findFirst({
      where: { user: { id: userId } },
      select: {
        id: true,
        names: true,
        lastNamePaterno: true,
        lastNameMaterno: true,
        gender: true,
        rudeCode: true,
        hasActiveQr: true,
        qrTokenVersion: true,
        carnetIssues: { orderBy: { createdAt: 'desc' }, take: 1, select: { reason: true } },
        enrollments: {
          where: {
            status: { in: [...CARNET_VALID_ENROLLMENT_STATUSES] },
            academicYear: { status: 'ACTIVE' },
          },
          take: 1,
          select: {
            classroom: {
              select: { level: true, shift: true, grade: true, section: true },
            },
            academicYear: { select: { name: true, year: true } },
          },
        },
      },
    });
    if (!student) {
      throw new NotFoundException(
        'No se encontró un registro de estudiante vinculado a tu usuario.',
      );
    }

    const enrollment = student.enrollments[0];
    const baseStatus = this.resolveStatus(student, student.carnetIssues[0]?.reason);
    // Sin inscripción vigente el QR no pasa en portería: no se muestra para no confundir.
    const status: CarnetStatus = baseStatus === 'ACTIVE' && !enrollment ? 'NOT_ENROLLED' : baseStatus;
    const usable = status === 'ACTIVE';

    return {
      isActive: usable,
      status,
      version: student.qrTokenVersion,
      token: usable ? this.generateSignedToken(student.id, student.qrTokenVersion) : null,
      student: {
        fullName: [student.names, student.lastNamePaterno, student.lastNameMaterno]
          .filter(Boolean)
          .join(' '),
        rudeCode: student.rudeCode,
        gender: student.gender,
      },
      classroom: enrollment?.classroom ?? null,
      academicYear: enrollment?.academicYear ?? null,
    };
  }

  /**
   * Emite (o vuelve a emitir) el carnet y deja constancia en el historial.
   * Si ya había un carnet activo, o si es una reposición, cambia la versión del QR:
   * así el carnet anterior (perdido, deteriorado o reimpreso) deja de funcionar.
   */
  private async issueCarnet(studentId: string, reason: CarnetIssueReason, opts: IssueOptions = {}) {
    const current = await this.prisma.student.findUnique({
      where: { id: studentId },
      select: { id: true, hasActiveQr: true, qrTokenVersion: true },
    });
    if (!current) throw new NotFoundException('Estudiante no encontrado');

    const isReplacement = reason === 'REPOSICION_PERDIDA' || reason === 'REPOSICION_DETERIORO';
    const rotate = current.hasActiveQr || isReplacement;

    const student = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.student.update({
        where: { id: studentId },
        data: {
          hasActiveQr: true,
          ...(rotate ? { qrTokenVersion: { increment: 1 } } : {}),
        },
        select: { id: true, qrTokenVersion: true },
      });
      await tx.carnetIssue.create({
        data: {
          studentId,
          version: updated.qrTokenVersion,
          reason,
          note: opts.note?.trim() || null,
          issuedById: opts.userId ?? null,
        },
      });
      return updated;
    });

    const qr = await this.toQrDataUrl(this.generateSignedToken(student.id, student.qrTokenVersion));
    return { student, qr, replacedPrevious: current.hasActiveQr };
  }

  async generateNewQR(studentId: string, userId?: string) {
    const { qr, student, replacedPrevious } = await this.issueCarnet(studentId, 'EMISION', { userId });
    return {
      message: replacedPrevious
        ? 'Se emitió un carnet nuevo. El carnet anterior ya no sirve para ingresar.'
        : 'Carnet activado y generado exitosamente',
      isActive: true,
      status: 'ACTIVE' as const,
      version: student.qrTokenVersion,
      qr,
    };
  }

  /** Reposición en un solo paso: anula el carnet actual y emite uno nuevo. */
  async reissueCarnet(
    studentId: string,
    reason: CarnetReissueReason,
    userId?: string,
    note?: string,
  ) {
    const { qr, student } = await this.issueCarnet(
      studentId,
      reason === 'PERDIDA' ? 'REPOSICION_PERDIDA' : 'REPOSICION_DETERIORO',
      { userId, note },
    );
    return {
      message:
        reason === 'PERDIDA'
          ? 'Carnet repuesto. El carnet perdido quedó anulado: si alguien lo presenta, portería lo verá como inválido.'
          : 'Carnet repuesto. El carnet anterior quedó anulado; retíralo al entregar el nuevo.',
      isActive: true,
      status: 'ACTIVE' as const,
      version: student.qrTokenVersion,
      qr,
    };
  }

  /**
   * Carnet para el lote de impresión. Si el estudiante ya tiene uno activo se reimprime
   * la misma versión (es el mismo carnet); si no tenía, se activa. Queda en el historial.
   */
  async carnetForBatch(studentId: string, userId?: string): Promise<string> {
    const current = await this.prisma.student.findUnique({
      where: { id: studentId },
      select: { id: true, hasActiveQr: true, qrTokenVersion: true },
    });
    if (!current) throw new NotFoundException('Estudiante no encontrado');

    if (!current.hasActiveQr) {
      const { qr } = await this.issueCarnet(studentId, 'LOTE', { userId });
      return qr;
    }
    await this.prisma.carnetIssue.create({
      data: { studentId, version: current.qrTokenVersion, reason: 'LOTE', issuedById: userId ?? null },
    });
    return this.toQrDataUrl(this.generateSignedToken(current.id, current.qrTokenVersion));
  }

  async revokeQR(studentId: string, userId?: string, note?: string) {
    const current = await this.prisma.student.findUnique({
      where: { id: studentId },
      select: { qrTokenVersion: true },
    });
    if (!current) throw new NotFoundException('Estudiante no encontrado');

    await this.prisma.$transaction([
      this.prisma.student.update({
        where: { id: studentId },
        data: { qrTokenVersion: { increment: 1 }, hasActiveQr: false },
      }),
      this.prisma.carnetIssue.create({
        data: {
          studentId,
          version: current.qrTokenVersion,
          reason: 'REVOCACION',
          note: note?.trim() || null,
          issuedById: userId ?? null,
        },
      }),
    ]);
    return {
      message:
        'Carnet revocado. El estudiante no podrá ingresar hasta emitir uno nuevo.',
    };
  }

  async getCarnetHistory(studentId: string) {
    const exists = await this.prisma.student.findUnique({ where: { id: studentId }, select: { id: true } });
    if (!exists) throw new NotFoundException('Estudiante no encontrado');
    return this.loadHistory(studentId, 50);
  }

  async requestMassiveCarnets(
    academicYearId: string,
    filters: { level?: any; classroomId?: string },
    userId: string,
  ) {
    await this.exportQueue.add('generate-massive-carnets', {
      academicYearId,
      ...filters,
      userId,
    });
    return {
      message: 'Generación de carnets iniciada en segundo plano.',
      status: 'processing',
    };
  }

  /**
   * Valida un QR escaneado (portería, pasillo, asistencia, ingreso a la app).
   * Exige firma válida, la versión vigente del carnet y una inscripción vigente en la gestión activa.
   */
  async validateQrToken(scannedToken: string): Promise<string> {
    const parts = (scannedToken ?? '').trim().split(':');
    if (parts.length !== 3)
      throw new BadRequestException('Formato de QR inválido o corrupto.');

    const [studentId, versionStr, hash] = parts;

    const payload = `${studentId}:${versionStr}`;
    const expectedHash = crypto
      .createHmac('sha256', this.getSecretKey())
      .update(payload)
      .digest('hex')
      .slice(0, 10);

    const hashBuffer = Buffer.from(hash, 'utf-8');
    const expectedBuffer = Buffer.from(expectedHash, 'utf-8');

    if (
      hashBuffer.length !== expectedBuffer.length ||
      !crypto.timingSafeEqual(hashBuffer, expectedBuffer)
    ) {
      throw new BadRequestException('Firma de QR adulterada (Posible Fraude).');
    }

    const student = await this.prisma.student.findUnique({
      where: { id: studentId },
      select: {
        qrTokenVersion: true,
        hasActiveQr: true,
        enrollments: {
          where: {
            status: { in: [...CARNET_VALID_ENROLLMENT_STATUSES] },
            academicYear: { status: 'ACTIVE' },
          },
          take: 1,
          select: { id: true },
        },
      },
    });

    if (!student) throw new NotFoundException('Estudiante no encontrado.');

    const scannedVersion = parseInt(versionStr, 10);
    if (student.hasActiveQr && scannedVersion < student.qrTokenVersion) {
      throw new ForbiddenException(
        'Este carnet fue REEMPLAZADO por uno nuevo (reposición). Retenga el carnet.',
      );
    }
    if (!student.hasActiveQr || student.qrTokenVersion !== scannedVersion) {
      throw new ForbiddenException(
        'Este Carnet ha sido REVOCADO o está INACTIVO. Retenga el carnet.',
      );
    }

    if (student.enrollments.length === 0) {
      throw new ForbiddenException(
        'El estudiante no tiene inscripción vigente en la gestión actual (retirado o trasladado). Retenga el carnet.',
      );
    }

    return studentId;
  }

  /**
   * Carnets vigentes, para reconocerlos en portería sin internet (mismas reglas que `validateQrToken`).
   *
   * De cada código va solo su huella SHA-256: con ella el celular reconoce el carnet, pero no puede
   * fabricarlo. No se agrega el id del estudiante: con él, la firma (corta) se podría adivinar probando.
   */
  async offlineCards() {
    const students = await this.prisma.student.findMany({
      where: {
        hasActiveQr: true,
        enrollments: {
          some: {
            status: { in: [...CARNET_VALID_ENROLLMENT_STATUSES] },
            academicYear: { status: 'ACTIVE' },
          },
        },
      },
      select: {
        id: true,
        qrTokenVersion: true,
        names: true,
        lastNamePaterno: true,
        lastNameMaterno: true,
        enrollments: {
          where: {
            status: { in: [...CARNET_VALID_ENROLLMENT_STATUSES] },
            academicYear: { status: 'ACTIVE' },
          },
          take: 1,
          select: { classroom: { select: { grade: true, section: true, level: true } } },
        },
      },
    });
    const cards = students
      .map((s) => {
        const c = s.enrollments[0]?.classroom;
        return {
          code: crypto
            .createHash('sha256')
            .update(this.generateSignedToken(s.id, s.qrTokenVersion))
            .digest('hex')
            .slice(0, 32),
          name: [s.lastNamePaterno, s.lastNameMaterno, s.names].filter(Boolean).join(' '),
          classroom: c ? `${c.grade} "${c.section}" - ${c.level}` : 'Sin Aula',
        };
      })
      // Por huella: que el orden no diga nada.
      .sort((a, b) => (a.code < b.code ? -1 : 1));
    return { cards };
  }

  downloadZip(fileName: string, res: Response) {
    sendExportZip(fileName, CARNETS_ZIP_PREFIX, res);
  }
}
