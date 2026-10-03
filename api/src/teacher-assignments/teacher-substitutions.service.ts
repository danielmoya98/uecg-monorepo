import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateSubstitutionDto } from './dto/create-substitution.dto';
import { QuerySubstitutionsDto } from './dto/query-substitutions.dto';
import { SubstitutionStatus } from '../../prisma/generated/client';

@Injectable()
export class TeacherSubstitutionsService {
  constructor(private readonly prisma: PrismaService) {}

  private parseLocalDate(dateStr: string): Date {
    const [year, month, day] = dateStr.split('-').map(Number);
    return new Date(Date.UTC(year, month - 1, day, 0, 0, 0));
  }

  async create(dto: CreateSubstitutionDto, currentUserId: string) {
    const startDate = this.parseLocalDate(dto.startDate);
    const endDate = this.parseLocalDate(dto.endDate);

    if (startDate > endDate) {
      throw new BadRequestException(
        'La fecha de inicio no puede ser posterior a la fecha de fin.',
      );
    }

    const assignment = await this.prisma.teacherAssignment.findUnique({
      where: { id: dto.teacherAssignmentId },
      include: {
        teacher: true,
        classroom: true,
        subject: true,
      },
    });

    if (!assignment) {
      throw new NotFoundException('Asignación docente no encontrada.');
    }

    if (assignment.teacherId === dto.substituteTeacherId) {
      throw new BadRequestException(
        'El docente titular no puede asignarse a sí mismo como suplente.',
      );
    }

    const substitute = await this.prisma.user.findUnique({
      where: { id: dto.substituteTeacherId },
    });

    if (!substitute || substitute.status !== 'ACTIVE') {
      throw new BadRequestException(
        'El docente suplente seleccionado no existe o no se encuentra activo.',
      );
    }

    // Verificar si ya existe una suplencia activa solapada para esta asignación
    const overlapping = await this.prisma.teacherSubstitution.findFirst({
      where: {
        teacherAssignmentId: dto.teacherAssignmentId,
        status: SubstitutionStatus.ACTIVE,
        AND: [
          { startDate: { lte: endDate } },
          { endDate: { gte: startDate } },
        ],
      },
    });

    if (overlapping) {
      throw new BadRequestException(
        'Ya existe una suplencia activa para esta carga horaria dentro del rango de fechas seleccionado.',
      );
    }

    return this.prisma.teacherSubstitution.create({
      data: {
        teacherAssignmentId: dto.teacherAssignmentId,
        originalTeacherId: assignment.teacherId,
        substituteTeacherId: dto.substituteTeacherId,
        startDate,
        endDate,
        reason: dto.reason,
        status: SubstitutionStatus.ACTIVE,
        createdById: currentUserId,
      },
      include: {
        teacherAssignment: {
          include: {
            classroom: true,
            subject: true,
          },
        },
        originalTeacher: {
          select: { id: true, fullName: true, email: true },
        },
        substituteTeacher: {
          select: { id: true, fullName: true, email: true },
        },
      },
    });
  }

  async findAll(query: QuerySubstitutionsDto) {
    const where: any = {};

    if (query.status) {
      where.status = query.status;
    }

    if (query.teacherId) {
      where.OR = [
        { originalTeacherId: query.teacherId },
        { substituteTeacherId: query.teacherId },
      ];
    }

    if (query.classroomId) {
      where.teacherAssignment = {
        classroomId: query.classroomId,
      };
    }

    return this.prisma.teacherSubstitution.findMany({
      where,
      include: {
        teacherAssignment: {
          include: {
            classroom: true,
            subject: true,
          },
        },
        originalTeacher: {
          select: { id: true, fullName: true, email: true },
        },
        substituteTeacher: {
          select: { id: true, fullName: true, email: true },
        },
        createdBy: {
          select: { id: true, fullName: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async cancel(id: string, currentUserId: string) {
    const substitution = await this.prisma.teacherSubstitution.findUnique({
      where: { id },
    });

    if (!substitution) {
      throw new NotFoundException('Suplencia no encontrada.');
    }

    if (substitution.status !== SubstitutionStatus.ACTIVE) {
      throw new BadRequestException(
        `No se puede cancelar una suplencia en estado ${substitution.status}.`,
      );
    }

    return this.prisma.teacherSubstitution.update({
      where: { id },
      data: {
        status: SubstitutionStatus.CANCELLED,
      },
      include: {
        teacherAssignment: {
          include: {
            classroom: true,
            subject: true,
          },
        },
        originalTeacher: {
          select: { id: true, fullName: true },
        },
        substituteTeacher: {
          select: { id: true, fullName: true },
        },
      },
    });
  }

  async getActiveSubstitutionsForTeacher(teacherId: string, date: Date) {
    return this.prisma.teacherSubstitution.findMany({
      where: {
        substituteTeacherId: teacherId,
        status: SubstitutionStatus.ACTIVE,
        startDate: { lte: date },
        endDate: { gte: date },
      },
      select: {
        teacherAssignmentId: true,
      },
    });
  }
}
