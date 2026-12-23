import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from "@nestjs/common";
import {
  fromIso,
  todayInBolivia,
  toIso,
} from "../calendar-seasons/calendar-seasons.service";
import { CURRENT_ENROLLMENT } from "../common/account-standing";
import { invitedWhere } from "../parent-meetings/meeting-families";
import { PrismaService } from "../prisma/prisma.service";
import { dayLabel } from "../school-events/reminder-message";
import { SystemNotificationsService } from "../system-notifications/system-notifications.service";
import type { CreateSurveyDto } from "./surveys.dto";

/** Con menos respuestas, el resultado delataría a quien respondió. */
export const MIN_ANSWERS = 3;
const MAX_DAYS = 90;

const AUDIENCE = { classrooms: { select: { classroomId: true } } } as const;
const OPTIONS = { orderBy: { position: "asc" } } as const;

/** Se responde hasta el último día inclusive, salvo que Dirección la cierre antes. */
const isOpen = (s: { closesOn: Date; closedAt: Date | null }) =>
  !s.closedAt && toIso(s.closesOn) >= todayInBolivia();

/**
 * Encuestas a las familias: una pregunta con opciones. Son anónimas de verdad: se guarda qué
 * tutor ya respondió y cuántos votos tiene cada opción, pero nunca qué eligió cada uno.
 */
@Injectable()
export class SurveysService {
  private readonly logger = new Logger(SurveysService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: SystemNotificationsService,
  ) {}

  // ───────────── Dirección ─────────────

  private activeYear() {
    return this.prisma.academicYear.findFirst({
      where: { status: "ACTIVE" },
      select: { id: true },
    });
  }

  private classroomsOf(academicYearId: string) {
    return this.prisma.classroom.findMany({
      where: { academicYearId },
      select: {
        id: true,
        level: true,
        grade: true,
        section: true,
        shift: true,
      },
      orderBy: [{ level: "asc" }, { grade: "asc" }, { section: "asc" }],
    });
  }

  async list() {
    const year = await this.activeYear();
    if (!year) return { minAnswers: MIN_ANSWERS, classrooms: [], surveys: [] };
    const [classrooms, surveys, families] = await Promise.all([
      this.classroomsOf(year.id),
      this.prisma.survey.findMany({
        where: { academicYearId: year.id },
        include: {
          ...AUDIENCE,
          options: OPTIONS,
          replies: { select: { guardianId: true } },
          createdBy: { select: { fullName: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
      this.prisma.enrollment.findMany({
        where: { ...CURRENT_ENROLLMENT, academicYearId: year.id },
        select: {
          classroomId: true,
          student: { select: { guardians: { select: { guardianId: true } } } },
        },
      }),
    ]);
    return {
      minAnswers: MIN_ANSWERS,
      classrooms,
      surveys: surveys.map((s) => {
        const invited = new Set(s.classrooms.map((c) => c.classroomId));
        const replied = new Set(s.replies.map((r) => r.guardianId));
        const asked = families.filter(
          (f) => !s.byClassroom || invited.has(f.classroomId),
        );
        const answers = s.options.reduce((n, o) => n + o.votes, 0);
        const visible = answers >= MIN_ANSWERS;
        return {
          id: s.id,
          question: s.question,
          closesOn: toIso(s.closesOn),
          open: isOpen(s),
          wholeSchool: !s.byClassroom,
          classroomIds: [...invited],
          createdBy: s.createdBy.fullName,
          families: asked.length,
          /** Familias en las que ya respondió al menos un tutor. */
          familiesReplied: asked.filter((f) =>
            f.student.guardians.some((g) => replied.has(g.guardianId)),
          ).length,
          answers,
          options: s.options.map((o) => ({
            id: o.id,
            text: o.text,
            votes: visible ? o.votes : null,
          })),
        };
      }),
    };
  }

  async create(dto: CreateSurveyDto, userId: string) {
    const year = await this.activeYear();
    if (!year) throw new BadRequestException("No hay una gestión activa.");
    if (dto.classroomIds.length > 0) {
      const valid = new Set(
        (await this.classroomsOf(year.id)).map((c) => c.id),
      );
      if (dto.classroomIds.some((id) => !valid.has(id)))
        throw new BadRequestException(
          "Uno de los cursos ya no existe en la gestión activa.",
        );
    }
    const closesOn = fromIso(dto.closesOn);
    // Un 31 de abril pasa el formato, pero no existe.
    if (Number.isNaN(closesOn.getTime()) || toIso(closesOn) !== dto.closesOn)
      throw new BadRequestException("La fecha no es válida.");
    const days =
      (closesOn.getTime() - fromIso(todayInBolivia()).getTime()) / 86_400_000;
    if (days < 0) throw new BadRequestException("Esa fecha ya pasó.");
    if (days > MAX_DAYS)
      throw new BadRequestException(
        `La encuesta puede estar abierta ${MAX_DAYS} días como máximo.`,
      );

    const survey = await this.prisma.survey.create({
      data: {
        academicYearId: year.id,
        question: dto.question,
        closesOn,
        byClassroom: dto.classroomIds.length > 0,
        classrooms: {
          create: dto.classroomIds.map((classroomId) => ({ classroomId })),
        },
        options: {
          create: dto.options.map((text, position) => ({ text, position })),
        },
        createdById: userId,
      },
      include: AUDIENCE,
    });
    void this.notify(survey).catch((error) =>
      this.logger.error(
        `No se avisó la encuesta ${survey.id}: ${String(error)}`,
      ),
    );
    return { id: survey.id };
  }

  async close(id: string) {
    const { count } = await this.prisma.survey.updateMany({
      where: {
        id,
        closedAt: null,
        closesOn: { gte: fromIso(todayInBolivia()) },
      },
      data: { closedAt: new Date() },
    });
    if (count === 0)
      throw new BadRequestException("La encuesta ya estaba cerrada.");
    return { id };
  }

  private async notify(
    survey: Parameters<typeof invitedWhere>[0] & {
      id: string;
      question: string;
      closesOn: Date;
    },
  ) {
    const users = await this.prisma.user.findMany({
      where: {
        status: "ACTIVE",
        guardian: {
          students: {
            some: {
              student: { enrollments: { some: invitedWhere(survey) } },
            },
          },
        },
      },
      select: { id: true },
    });
    await this.notifications.createInBatches(
      users.map(({ id }) => ({
        userId: id,
        dto: {
          type: "ACTION_REQUIRED" as const,
          category: "NOTICE" as const,
          title: "Encuesta del colegio",
          message: `${survey.question} Responde en «Avisos» hasta el ${dayLabel(survey.closesOn)}. Es anónima.`,
          metadata: { type: "SURVEY", surveyId: survey.id },
        },
      })),
    );
  }

  // ───────────── Tutor ─────────────

  /** Encuestas abiertas que le corresponden por alguno de sus hijos. */
  async mine(userId: string) {
    const guardian = await this.prisma.guardian.findFirst({
      where: { user: { id: userId } },
      select: { id: true },
    });
    if (!guardian) return [];
    const [children, surveys] = await Promise.all([
      this.prisma.enrollment.findMany({
        where: {
          ...CURRENT_ENROLLMENT,
          student: { guardians: { some: { guardianId: guardian.id } } },
        },
        select: { classroomId: true, academicYearId: true },
      }),
      this.prisma.survey.findMany({
        where: {
          academicYear: { status: "ACTIVE" },
          closedAt: null,
          closesOn: { gte: fromIso(todayInBolivia()) },
        },
        include: {
          ...AUDIENCE,
          options: { ...OPTIONS, select: { id: true, text: true } },
          replies: { where: { guardianId: guardian.id } },
        },
        orderBy: [{ closesOn: "asc" }, { createdAt: "asc" }],
      }),
    ]);
    return surveys
      .filter((s) =>
        children.some(
          (c) =>
            c.academicYearId === s.academicYearId &&
            (!s.byClassroom ||
              s.classrooms.some((x) => x.classroomId === c.classroomId)),
        ),
      )
      .map((s) => ({
        id: s.id,
        question: s.question,
        closesOn: toIso(s.closesOn),
        options: s.options,
        answered: s.replies.length > 0,
      }));
  }

  async reply(id: string, optionId: string, userId: string) {
    const survey = await this.prisma.survey.findUnique({
      where: { id },
      include: { ...AUDIENCE, options: { select: { id: true } } },
    });
    const guardian =
      survey &&
      (await this.prisma.guardian.findFirst({
        where: {
          user: { id: userId },
          students: {
            some: { student: { enrollments: { some: invitedWhere(survey) } } },
          },
        },
        select: { id: true },
      }));
    if (!survey || !guardian)
      throw new NotFoundException("Esta encuesta no es para ti.");
    if (!isOpen(survey))
      throw new BadRequestException("La encuesta ya se cerró.");
    if (!survey.options.some((o) => o.id === optionId))
      throw new BadRequestException("Esa opción no existe.");
    try {
      // Las dos o ninguna: la clave única impide que un tutor sume dos veces.
      await this.prisma.$transaction([
        this.prisma.surveyReply.create({
          data: { surveyId: id, guardianId: guardian.id },
        }),
        this.prisma.surveyOption.update({
          where: { id: optionId },
          data: { votes: { increment: 1 } },
        }),
      ]);
    } catch (error) {
      if ((error as { code?: string }).code === "P2002")
        throw new ConflictException("Ya respondiste esta encuesta.");
      throw error;
    }
    return { id };
  }
}
