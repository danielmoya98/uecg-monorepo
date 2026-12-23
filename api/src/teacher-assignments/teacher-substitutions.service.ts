import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PrismaService } from '../prisma/prisma.service';
import { todayInBolivia } from '../calendar-seasons/calendar-seasons.service';
import { utcDate } from './substitution-coverage';
import { CreateSubstitutionDto } from './dto/create-substitution.dto';
import { QuerySubstitutionsDto } from './dto/query-substitutions.dto';
import { SubstitutionStatus } from '../../prisma/generated/client';

/** Roles que pueden dictar clases (y por tanto suplir). */
export const TEACHING_ROLES = ['DOCENTE', 'PROFESOR'];

export interface SubstitutionEvent {
  substitutionId: string;
}

@Injectable()
export class TeacherSubstitutionsService {
  private readonly logger = new Logger(TeacherSubstitutionsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly events: EventEmitter2,
  ) {}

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
      include: { role: { select: { name: true } } },
    });

    if (!substitute || substitute.status !== 'ACTIVE') {
      throw new BadRequestException(
        'El docente suplente seleccionado no existe o no se encuentra activo.',
      );
    }

    if (!TEACHING_ROLES.includes(substitute.role?.name ?? '')) {
      throw new BadRequestException(
        `${substitute.fullName} no es docente: solo un docente puede cubrir una suplencia.`,
      );
    }

    if (endDate < utcDate(todayInBolivia())) {
      throw new BadRequestException('La suplencia no puede terminar en una fecha pasada.');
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

    const created = await this.prisma.teacherSubstitution.create({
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

    this.events.emit('teacher.substitution.created', {
      substitutionId: created.id,
    } satisfies SubstitutionEvent);
    return created;
  }

  /** Suplencias donde el docente cubre o es cubierto (vigentes y próximas primero). */
  async findMine(userId: string) {
    await this.completeExpired();
    return this.prisma.teacherSubstitution.findMany({
      where: {
        OR: [{ originalTeacherId: userId }, { substituteTeacherId: userId }],
      },
      include: {
        teacherAssignment: {
          include: {
            classroom: { select: { id: true, grade: true, section: true, level: true, shift: true } },
            subject: { select: { id: true, name: true } },
          },
        },
        originalTeacher: { select: { id: true, fullName: true } },
        substituteTeacher: { select: { id: true, fullName: true } },
      },
      orderBy: [{ status: 'asc' }, { startDate: 'desc' }],
      take: 50,
    });
  }

  /**
   * Las suplencias cuya fecha de fin ya pasó quedan como COMPLETED. Corre cada
   * madrugada y también antes de listar, para no depender solo del cron.
   */
  @Cron('5 0 * * *', { timeZone: 'America/La_Paz' })
  async completeExpired() {
    const { count } = await this.prisma.teacherSubstitution.updateMany({
      where: {
        status: SubstitutionStatus.ACTIVE,
        endDate: { lt: utcDate(todayInBolivia()) },
      },
      data: { status: SubstitutionStatus.COMPLETED },
    });
    if (count > 0) this.logger.log(`${count} suplencia(s) terminada(s) marcadas como COMPLETED`);
    return count;
  }

  async findAll(query: QuerySubstitutionsDto) {
    await this.completeExpired();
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

    const cancelled = await this.prisma.teacherSubstitution.update({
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

    this.events.emit('teacher.substitution.cancelled', {
      substitutionId: cancelled.id,
    } satisfies SubstitutionEvent);
    return cancelled;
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
