import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { SystemPermissions } from "../auth/constants/permissions.constant";
import type { AuthenticatedUser } from "../auth/interfaces/authenticated-user.interface";
import { todayInBolivia } from "../calendar-seasons/calendar-seasons.service";
import { CURRENT_ENROLLMENT } from "../common/account-standing";
import { PrismaService } from "../prisma/prisma.service";
import { utcDate } from "../teacher-assignments/substitution-coverage";
import type {
  CreateObservationDto,
  UpdateObservationDto,
} from "./dto/student-observations.dto";

const EDIT_WINDOW_MS = 24 * 3_600_000;
const editableSince = () => new Date(Date.now() - EDIT_WINDOW_MS);
const isDireccion = ({ permissions }: AuthenticatedUser) =>
  permissions.includes(SystemPermissions.MANAGE_ALL) ||
  permissions.includes(SystemPermissions.MANAGE_ALL_TEACHER_ASSIGNMENT);

/**
 * Observaciones de seguimiento. Cada docente ve solo las suyas (ninguna, si no escribió); el asesor actual del curso y
 * Dirección ven todas las del estudiante, también las de gestiones anteriores. Escriben los
 * docentes del estudiante (o quien los suple hoy) y su asesor.
 */
@Injectable()
export class StudentObservationsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(user: AuthenticatedUser, enrollmentId: string) {
    const { studentId, isAdvisor, subjects } = await this.access(
      user,
      enrollmentId,
    );
    const seesAll = isAdvisor || isDireccion(user);
    const canWrite = isAdvisor || subjects.length > 0;
    const rows = await this.prisma.studentObservation.findMany({
      where: {
        enrollment: { studentId },
        ...(!seesAll && { authorId: user.userId }),
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      select: {
        id: true,
        kind: true,
        text: true,
        createdAt: true,
        editedAt: true,
        authorId: true,
        author: { select: { fullName: true } },
        subject: { select: { name: true } },
        enrollment: { select: { academicYear: { select: { year: true } } } },
      },
    });
    const since = editableSince();
    return {
      scope: seesAll ? "ALL" : "OWN",
      canWrite,
      isAdvisor,
      subjects,
      items: rows.map(({ authorId, author, subject, enrollment, ...o }) => ({
        ...o,
        author: author.fullName,
        subject: subject?.name ?? null,
        year: enrollment.academicYear.year,
        canEdit: authorId === user.userId && o.createdAt >= since,
      })),
    };
  }

  async create(
    user: AuthenticatedUser,
    enrollmentId: string,
    { subjectId, kind, text }: CreateObservationDto,
  ) {
    const { isAdvisor, subjects } = await this.access(user, enrollmentId);
    if (!isAdvisor && !subjects.length) throw this.notYours();
    if (subjectId && !subjects.some((s) => s.id === subjectId))
      throw new BadRequestException("No dictas esa materia a este estudiante.");
    if (!subjectId && !isAdvisor)
      throw new BadRequestException("Elige la materia de la observación.");
    return this.prisma.studentObservation.create({
      data: { enrollmentId, authorId: user.userId, subjectId, kind, text },
      select: { id: true },
    });
  }

  async update(
    user: AuthenticatedUser,
    id: string,
    { kind, text }: UpdateObservationDto,
  ) {
    const { count } = await this.prisma.studentObservation.updateMany({
      where: this.stillMine(user, id),
      data: { kind, text, editedAt: new Date() },
    });
    if (!count) await this.explain(user, id);
    return { id };
  }

  async remove(user: AuthenticatedUser, id: string) {
    const { count } = await this.prisma.studentObservation.deleteMany({
      where: this.stillMine(user, id),
    });
    if (!count) await this.explain(user, id);
    return { id };
  }

  private stillMine(user: AuthenticatedUser, id: string) {
    return {
      id,
      authorId: user.userId,
      createdAt: { gte: editableSince() },
    };
  }

  private async explain(user: AuthenticatedUser, id: string): Promise<never> {
    const mine = await this.prisma.studentObservation.count({
      where: { id, authorId: user.userId },
    });
    if (mine)
      throw new ConflictException(
        "Pasaron 24 horas: la observación ya no se puede cambiar ni borrar.",
      );
    throw new NotFoundException("Esa observación no existe o no es tuya.");
  }

  private notYours() {
    return new NotFoundException("No es estudiante de tus materias.");
  }

  /** Qué es el usuario para el estudiante hoy: su asesor, docente de qué materias, o nada. */
  private async access({ userId }: AuthenticatedUser, enrollmentId: string) {
    const enrollment = await this.prisma.enrollment.findUnique({
      where: { id: enrollmentId },
      select: { studentId: true },
    });
    if (!enrollment) throw this.notYours();

    const today = utcDate(todayInBolivia());
    // Sin inscripción vigente (gestión pasada, retirado) solo se consulta.
    const current = await this.prisma.enrollment.findFirst({
      where: { id: enrollmentId, ...CURRENT_ENROLLMENT },
      select: {
        classroom: {
          select: {
            advisorId: true,
            subjectAssignments: {
              where: {
                OR: [
                  { teacherId: userId },
                  {
                    substitutions: {
                      some: {
                        substituteTeacherId: userId,
                        status: "ACTIVE",
                        startDate: { lte: today },
                        endDate: { gte: today },
                      },
                    },
                  },
                ],
              },
              select: { subject: { select: { id: true, name: true } } },
              orderBy: { subject: { name: "asc" } },
            },
          },
        },
      },
    });
    return {
      studentId: enrollment.studentId,
      isAdvisor: current?.classroom.advisorId === userId,
      subjects:
        current?.classroom.subjectAssignments.map((a) => a.subject) ?? [],
    };
  }
}
