import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateGradeExtensionDto } from './dto/create-grade-extension.dto';
import { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { ExtensionStatus } from '../../prisma/generated/client';

@Injectable()
export class GradeExtensionsService {
  private readonly logger = new Logger(GradeExtensionsService.name);

  constructor(private prisma: PrismaService) {}

  /**
   * Concede una prórroga extraordinaria a un docente rezagado.
   * Exclusivo para Director o Superadmin.
   */
  async createExtension(dto: CreateGradeExtensionDto, user: AuthenticatedUser) {
    const expiresDate = new Date(dto.expiresAt);
    if (isNaN(expiresDate.getTime())) {
      throw new BadRequestException('Fecha de expiración inválida.');
    }

    if (expiresDate <= new Date()) {
      throw new BadRequestException(
        'La fecha de expiración debe ser posterior a la fecha y hora actual.',
      );
    }

    const teacher = await this.prisma.user.findUnique({
      where: { id: dto.teacherId },
    });
    if (!teacher) {
      throw new NotFoundException('El docente indicado no existe.');
    }

    const trimester = await this.prisma.trimester.findUnique({
      where: { id: dto.trimesterId },
    });
    if (!trimester) {
      throw new NotFoundException('El trimestre indicado no existe.');
    }

    if (dto.teacherAssignmentId) {
      const assignment = await this.prisma.teacherAssignment.findUnique({
        where: { id: dto.teacherAssignmentId },
      });
      if (!assignment) {
        throw new NotFoundException('La asignación docente indicada no existe.');
      }
    }

    // Cancelar/Revocar prórrogas activas previas que cubran el mismo docente + trimestre
    await this.prisma.gradeSubmissionExtension.updateMany({
      where: {
        teacherId: dto.teacherId,
        trimesterId: dto.trimesterId,
        status: ExtensionStatus.ACTIVE,
        teacherAssignmentId: dto.teacherAssignmentId || null,
      },
      data: {
        status: ExtensionStatus.REVOKED,
      },
    });

    const extension = await this.prisma.gradeSubmissionExtension.create({
      data: {
        teacherId: dto.teacherId,
        teacherAssignmentId: dto.teacherAssignmentId,
        trimesterId: dto.trimesterId,
        grantedById: user.userId,
        reason: dto.reason,
        expiresAt: expiresDate,
        status: ExtensionStatus.ACTIVE,
      },
      include: {
        teacher: {
          select: {
            id: true,
            fullName: true,
            email: true,
          },
        },
        teacherAssignment: {
          include: {
            classroom: true,
            subject: true,
          },
        },
        trimester: true,
        grantedBy: {
          select: {
            id: true,
            fullName: true,
          },
        },
      },
    });

    this.logger.log(
      `Prórroga de calificaciones otorgada a ${teacher.fullName} hasta ${expiresDate.toISOString()} por ${user.email}`,
    );

    return extension;
  }

  /**
   * Verifica si existe una prórroga activa vigente para el docente, trimestre y asignación.
   */
  async findActiveExtension(
    teacherId: string,
    trimesterId: string,
    teacherAssignmentId?: string,
  ) {
    const now = new Date();

    const extension = await this.prisma.gradeSubmissionExtension.findFirst({
      where: {
        teacherId,
        trimesterId,
        status: ExtensionStatus.ACTIVE,
        expiresAt: { gt: now },
        OR: [
          { teacherAssignmentId: null },
          ...(teacherAssignmentId ? [{ teacherAssignmentId }] : []),
        ],
      },
      include: {
        grantedBy: {
          select: {
            fullName: true,
          },
        },
      },
    });

    return extension;
  }

  /**
   * Lista todas las prórrogas registradas en el sistema (filtros opcionales).
   */
  async findAll(trimesterId?: string, teacherId?: string) {
    return this.prisma.gradeSubmissionExtension.findMany({
      where: {
        ...(trimesterId && { trimesterId }),
        ...(teacherId && { teacherId }),
      },
      include: {
        teacher: {
          select: {
            id: true,
            fullName: true,
            email: true,
          },
        },
        teacherAssignment: {
          include: {
            classroom: true,
            subject: true,
          },
        },
        trimester: true,
        grantedBy: {
          select: {
            id: true,
            fullName: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  /**
   * Obtiene las prórrogas activas del docente en sesión.
   */
  async getMyActiveExtensions(teacherId: string) {
    const now = new Date();
    return this.prisma.gradeSubmissionExtension.findMany({
      where: {
        teacherId,
        status: ExtensionStatus.ACTIVE,
        expiresAt: { gt: now },
      },
      include: {
        teacherAssignment: {
          include: {
            classroom: true,
            subject: true,
          },
        },
        trimester: true,
        grantedBy: {
          select: {
            fullName: true,
          },
        },
      },
      orderBy: {
        expiresAt: 'asc',
      },
    });
  }

  /**
   * Revoca manualmente una prórroga activa.
   */
  async revokeExtension(id: string) {
    const extension = await this.prisma.gradeSubmissionExtension.findUnique({
      where: { id },
    });
    if (!extension) {
      throw new NotFoundException('Prórroga no encontrada.');
    }

    return this.prisma.gradeSubmissionExtension.update({
      where: { id },
      data: {
        status: ExtensionStatus.REVOKED,
      },
    });
  }
}
