import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SystemNotificationsService } from '../system-notifications/system-notifications.service';
import type { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { GradeExtensionsService } from './grade-extensions.service';
import {
  ApproveExtensionRequestDto,
  CreateExtensionRequestDto,
  RejectExtensionRequestDto,
} from './dto/grade-extension-request.dto';

type RequestStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';

const INCLUDE = {
  teacher: { select: { id: true, fullName: true } },
  resolvedBy: { select: { id: true, fullName: true } },
  trimester: { select: { id: true, name: true } },
  teacherAssignment: {
    select: {
      id: true,
      subject: { select: { name: true } },
      classroom: { select: { grade: true, section: true, level: true } },
    },
  },
} as const;

@Injectable()
export class GradeExtensionRequestsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly extensions: GradeExtensionsService,
    private readonly notifications: SystemNotificationsService,
  ) {}

  /** El docente pide más plazo para cargar notas. */
  async create(user: AuthenticatedUser, dto: CreateExtensionRequestDto) {
    const trimester = await this.prisma.trimester.findUnique({
      where: { id: dto.trimesterId },
    });
    if (!trimester) throw new NotFoundException('El trimestre indicado no existe.');

    if (dto.teacherAssignmentId) {
      const assignment = await this.prisma.teacherAssignment.findUnique({
        where: { id: dto.teacherAssignmentId },
      });
      if (!assignment || assignment.teacherId !== user.userId) {
        throw new ForbiddenException('Solo puedes pedir prórroga de tus propias materias.');
      }
    }

    let requestedUntil: Date | undefined;
    if (dto.requestedUntil) {
      requestedUntil = new Date(dto.requestedUntil);
      if (requestedUntil <= new Date()) {
        throw new BadRequestException('La fecha solicitada debe ser futura.');
      }
    }

    const duplicate = await this.prisma.gradeExtensionRequest.findFirst({
      where: {
        teacherId: user.userId,
        trimesterId: dto.trimesterId,
        teacherAssignmentId: dto.teacherAssignmentId ?? null,
        status: 'PENDING',
      },
    });
    if (duplicate) {
      throw new ConflictException(
        'Ya tienes una solicitud pendiente para esto. Espera la respuesta de Dirección.',
      );
    }

    const created = await this.prisma.gradeExtensionRequest.create({
      data: {
        teacherId: user.userId,
        teacherAssignmentId: dto.teacherAssignmentId,
        trimesterId: dto.trimesterId,
        reason: dto.reason.trim(),
        requestedUntil,
      },
      include: INCLUDE,
    });

    await this.safeNotifyDirection(
      'Solicitud de prórroga de notas',
      `${created.teacher.fullName} pide más plazo para cargar notas (${created.trimester.name.replace(/_/g, ' ')}).`,
    );

    return created;
  }

  listMine(userId: string) {
    return this.prisma.gradeExtensionRequest.findMany({
      where: { teacherId: userId },
      include: INCLUDE,
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }

  /** Bandeja de Dirección. */
  list(status?: RequestStatus) {
    return this.prisma.gradeExtensionRequest.findMany({
      where: status ? { status } : undefined,
      include: INCLUDE,
      orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
      take: 200,
    });
  }

  async approve(id: string, dto: ApproveExtensionRequestDto, user: AuthenticatedUser) {
    const request = await this.getPending(id);

    // Reutiliza la lógica oficial de prórrogas (valida fecha, revoca previas)
    const extension = await this.extensions.createExtension(
      {
        teacherId: request.teacherId,
        teacherAssignmentId: request.teacherAssignmentId ?? undefined,
        trimesterId: request.trimesterId,
        reason: `Solicitud del docente: ${request.reason}`.slice(0, 900),
        expiresAt: dto.expiresAt,
      },
      user,
    );

    const updated = await this.prisma.gradeExtensionRequest.update({
      where: { id },
      data: {
        status: 'APPROVED',
        resolvedById: user.userId,
        resolvedAt: new Date(),
        resolutionNote: dto.note?.trim() || null,
        extensionId: (extension as { id: string }).id,
      },
      include: INCLUDE,
    });

    await this.safeNotifyTeacher(
      request.teacherId,
      'SUCCESS',
      'Prórroga aprobada',
      `Dirección aprobó tu prórroga hasta el ${new Date(dto.expiresAt).toLocaleString('es-BO', { timeZone: 'America/La_Paz' })}.`,
    );
    return updated;
  }

  async reject(id: string, dto: RejectExtensionRequestDto, user: AuthenticatedUser) {
    const request = await this.getPending(id);
    const updated = await this.prisma.gradeExtensionRequest.update({
      where: { id },
      data: {
        status: 'REJECTED',
        resolvedById: user.userId,
        resolvedAt: new Date(),
        resolutionNote: dto.note.trim(),
      },
      include: INCLUDE,
    });
    await this.safeNotifyTeacher(
      request.teacherId,
      'WARNING',
      'Prórroga no aprobada',
      `Dirección no aprobó tu solicitud: ${dto.note.trim()}`,
    );
    return updated;
  }

  /** El docente retira su propia solicitud pendiente. */
  async cancel(id: string, user: AuthenticatedUser) {
    const request = await this.getPending(id);
    if (request.teacherId !== user.userId) {
      throw new ForbiddenException('Solo puedes cancelar tus propias solicitudes.');
    }
    return this.prisma.gradeExtensionRequest.update({
      where: { id },
      data: { status: 'CANCELLED', resolvedAt: new Date() },
      include: INCLUDE,
    });
  }

  private async getPending(id: string) {
    const request = await this.prisma.gradeExtensionRequest.findUnique({
      where: { id },
    });
    if (!request) throw new NotFoundException('Solicitud no encontrada.');
    if (request.status !== 'PENDING') {
      throw new ConflictException('Esta solicitud ya fue resuelta.');
    }
    return request;
  }

  // Las notificaciones nunca deben tumbar la operación principal
  private async safeNotifyDirection(title: string, message: string) {
    try {
      await this.notifications.notifyPermission(['manage:all:GradeExtension'], {
        type: 'ACTION_REQUIRED' as never,
        title,
        message,
        link: '/grades?panel=extensions',
      });
    } catch {
      /* noop */
    }
  }

  private async safeNotifyTeacher(
    userId: string,
    type: 'SUCCESS' | 'WARNING',
    title: string,
    message: string,
  ) {
    try {
      await this.notifications.createNotification(userId, {
        type: type as never,
        title,
        message,
        link: '/grades',
      });
    } catch {
      /* noop */
    }
  }
}
