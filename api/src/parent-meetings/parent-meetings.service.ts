import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from "@nestjs/common";
import { SystemPermissions } from "../auth/constants/permissions.constant";
import type { AuthenticatedUser } from "../auth/interfaces/authenticated-user.interface";
import {
  fromIso,
  todayInBolivia,
  toIso,
} from "../calendar-seasons/calendar-seasons.service";
import { CURRENT_ENROLLMENT } from "../common/account-standing";
import { PrismaService } from "../prisma/prisma.service";
import { dayLabel } from "../school-events/reminder-message";
import { SystemNotificationsService } from "../system-notifications/system-notifications.service";
import {
  familyAnswer,
  fullName,
  invitedWhere,
  PERSON,
  startsAt,
} from "./meeting-families";
import type {
  CreateParentMeetingDto,
  MeetingAttendanceDto,
  ReplyParentMeetingDto,
} from "./parent-meetings.dto";

const CLASSROOM = {
  id: true,
  level: true,
  grade: true,
  section: true,
  shift: true,
} as const;
const MEETING = {
  classrooms: { select: { classroomId: true } },
  createdBy: { select: { fullName: true } },
} as const;

/**
 * Reuniones de padres. Dirección convoca a todo el colegio o a los cursos que elija; el asesor,
 * solo a su curso. El tutor responde una vez, aunque tenga varios hijos convocados.
 */
@Injectable()
export class ParentMeetingsService {
  private readonly logger = new Logger(ParentMeetingsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: SystemNotificationsService,
  ) {}

  // ───────────── Panel ─────────────

  /** Gestión activa y cursos sobre los que puede actuar este usuario. */
  private async scope(user: AuthenticatedUser) {
    const all = [
      SystemPermissions.MANAGE_ALL,
      SystemPermissions.MANAGE_ALL_CITATION,
    ].some((p) => user.permissions?.includes(p));
    const year = await this.prisma.academicYear.findFirst({
      where: { status: "ACTIVE" },
      select: { id: true, year: true },
    });
    const classrooms = year
      ? await this.prisma.classroom.findMany({
          where: {
            academicYearId: year.id,
            ...(!all && { advisorId: user.userId }),
          },
          select: CLASSROOM,
          orderBy: [{ level: "asc" }, { grade: "asc" }, { section: "asc" }],
        })
      : [];
    return { all, year, classrooms, ids: classrooms.map((c) => c.id) };
  }

  async list(user: AuthenticatedUser) {
    const { all, year, classrooms, ids } = await this.scope(user);
    if (!year || (!all && ids.length === 0))
      return { canInviteAll: all, classrooms, meetings: [] };
    const [meetings, families] = await Promise.all([
      this.prisma.parentMeeting.findMany({
        where: {
          academicYearId: year.id,
          ...(!all && {
            OR: [
              { byClassroom: false },
              { classrooms: { some: { classroomId: { in: ids } } } },
            ],
          }),
        },
        include: {
          ...MEETING,
          replies: {
            select: { guardianId: true, attending: true, attended: true },
          },
        },
        orderBy: [{ date: "desc" }, { time: "desc" }],
      }),
      this.prisma.enrollment.findMany({
        where: {
          ...CURRENT_ENROLLMENT,
          academicYearId: year.id,
          ...(!all && { classroomId: { in: ids } }),
        },
        select: {
          classroomId: true,
          student: {
            select: { guardians: { select: { guardianId: true } } },
          },
        },
      }),
    ]);
    return {
      canInviteAll: all,
      classrooms,
      meetings: meetings.map(({ replies, ...m }) => {
        const invited = new Set(m.classrooms.map((c) => c.classroomId));
        const replyOf = new Map(replies.map((r) => [r.guardianId, r]));
        const totals = { families: 0, YES: 0, NO: 0, PENDING: 0, attended: 0 };
        for (const { classroomId, student } of families) {
          if (m.byClassroom && !invited.has(classroomId)) continue;
          const own = student.guardians.map((g) => replyOf.get(g.guardianId));
          totals.families++;
          totals[familyAnswer(own)]++;
          if (own.some((r) => r?.attended)) totals.attended++;
        }
        return { ...this.view(m, user, all), totals };
      }),
    };
  }

  /** Familias convocadas (las del asesor: solo su curso), con su respuesta y asistencia. */
  async detail(id: string, user: AuthenticatedUser) {
    const { meeting, all, ids } = await this.visible(id, user);
    const enrollments = await this.prisma.enrollment.findMany({
      where: { AND: [invitedWhere(meeting), { classroomId: { in: ids } }] },
      select: {
        id: true,
        studentId: true,
        classroom: { select: CLASSROOM },
        student: {
          select: {
            ...PERSON,
            guardians: {
              select: {
                relationship: true,
                guardian: {
                  select: {
                    id: true,
                    ...PERSON,
                    user: { select: { status: true } },
                    meetingReplies: { where: { meetingId: id } },
                  },
                },
              },
            },
          },
        },
      },
    });
    const rows = enrollments
      .map(({ id: enrollmentId, studentId, classroom, student }) => ({
        enrollmentId,
        studentId,
        student: fullName(student),
        classroom,
        answer: familyAnswer(
          student.guardians.map((g) => g.guardian.meetingReplies[0]),
        ),
        guardians: student.guardians.map(({ relationship, guardian: g }) => ({
          id: g.id,
          fullName: fullName(g),
          relationship,
          hasApp: g.user?.status === "ACTIVE",
          attending: g.meetingReplies[0]?.attending ?? null,
          comment: g.meetingReplies[0]?.comment ?? null,
          attended: g.meetingReplies[0]?.attended ?? false,
        })),
      }))
      .sort((a, b) => a.student.localeCompare(b.student, "es"));
    return { ...this.view(meeting, user, all), rows };
  }

  async create(dto: CreateParentMeetingDto, user: AuthenticatedUser) {
    const { all, year, ids } = await this.scope(user);
    if (!year) throw new BadRequestException("No hay una gestión activa.");
    if (!all && dto.classroomIds.length === 0)
      throw new ForbiddenException("Elige el curso que asesoras.");
    if (dto.classroomIds.some((id) => !ids.includes(id)))
      throw new ForbiddenException(
        all
          ? "Uno de los cursos ya no existe en la gestión activa."
          : "Solo puedes convocar a los tutores del curso que asesoras.",
      );
    const date = fromIso(dto.date);
    // Un 31 de abril pasa el formato, pero no existe.
    if (Number.isNaN(date.getTime()) || toIso(date) !== dto.date)
      throw new BadRequestException("La fecha no es válida.");
    if (date.getUTCFullYear() !== year.year)
      throw new BadRequestException(
        `La fecha debe estar dentro de la gestión ${year.year}.`,
      );
    if (startsAt({ date, time: dto.time }) <= new Date())
      throw new BadRequestException("Esa fecha y hora ya pasaron.");

    const meeting = await this.prisma.parentMeeting.create({
      data: {
        academicYearId: year.id,
        title: dto.title,
        topics: dto.topics || null,
        date,
        time: dto.time,
        place: dto.place,
        byClassroom: dto.classroomIds.length > 0,
        classrooms: {
          create: dto.classroomIds.map((classroomId) => ({ classroomId })),
        },
        createdById: user.userId,
      },
      include: MEETING,
    });
    this.notify(
      meeting,
      "ACTION_REQUIRED",
      "Reunión de padres",
      `${meeting.title}: ${dayLabel(date)}, ${meeting.time}, en ${meeting.place}. Confirma en «Avisos» si asistirás.`,
    );
    return { id: meeting.id };
  }

  async cancel(id: string, user: AuthenticatedUser) {
    const { meeting, all } = await this.visible(id, user);
    if (!all && meeting.createdById !== user.userId)
      throw new ForbiddenException(
        "Solo la cancela quien la convocó o Dirección.",
      );
    if (startsAt(meeting) <= new Date())
      throw new BadRequestException("La reunión ya empezó.");
    const { count } = await this.prisma.parentMeeting.updateMany({
      where: { id, cancelledAt: null },
      data: { cancelledAt: new Date() },
    });
    if (count === 0)
      throw new BadRequestException("La reunión ya estaba cancelada.");
    this.notify(
      meeting,
      "WARNING",
      "Reunión de padres cancelada",
      `Ya no se realizará: ${meeting.title}, ${dayLabel(meeting.date)}, ${meeting.time}.`,
    );
    return { id };
  }

  async setAttendance(
    id: string,
    { guardianId, attended }: MeetingAttendanceDto,
    user: AuthenticatedUser,
  ) {
    const { meeting, ids } = await this.visible(id, user);
    if (meeting.cancelledAt)
      throw new BadRequestException("La reunión está cancelada.");
    if (toIso(meeting.date) > todayInBolivia())
      throw new BadRequestException(
        "La asistencia se marca desde el día de la reunión.",
      );
    const invited = await this.prisma.enrollment.count({
      where: {
        AND: [invitedWhere(meeting), { classroomId: { in: ids } }],
        student: { guardians: { some: { guardianId } } },
      },
    });
    if (invited === 0)
      throw new NotFoundException("Ese tutor no está convocado.");
    await this.prisma.parentMeetingReply.upsert({
      where: { meetingId_guardianId: { meetingId: id, guardianId } },
      create: { meetingId: id, guardianId, attended },
      update: { attended },
    });
    return { guardianId, attended };
  }

  private async visible(id: string, user: AuthenticatedUser) {
    const [{ all, year, ids }, meeting] = await Promise.all([
      this.scope(user),
      this.prisma.parentMeeting.findUnique({
        where: { id },
        include: MEETING,
      }),
    ]);
    const mine =
      all ||
      (ids.length > 0 &&
        (!meeting?.byClassroom ||
          meeting.classrooms.some((c) => ids.includes(c.classroomId))));
    if (!meeting || !mine || meeting.academicYearId !== year?.id)
      throw new NotFoundException("La reunión no existe.");
    return { meeting, all, ids };
  }

  private view(
    m: {
      id: string;
      title: string;
      topics: string | null;
      date: Date;
      time: string;
      place: string;
      byClassroom: boolean;
      classrooms: { classroomId: string }[];
      cancelledAt: Date | null;
      createdById: string;
      createdBy: { fullName: string };
    },
    user: AuthenticatedUser,
    all: boolean,
  ) {
    const started = startsAt(m) <= new Date();
    return {
      id: m.id,
      title: m.title,
      topics: m.topics,
      date: toIso(m.date),
      time: m.time,
      place: m.place,
      wholeSchool: !m.byClassroom,
      classroomIds: m.classrooms.map((c) => c.classroomId),
      createdBy: m.createdBy.fullName,
      status: m.cancelledAt ? "CANCELLED" : started ? "PAST" : "UPCOMING",
      canCancel:
        !m.cancelledAt && !started && (all || m.createdById === user.userId),
      canMarkAttendance: !m.cancelledAt && toIso(m.date) <= todayInBolivia(),
    };
  }

  /** Avisa a los tutores convocados. No demora ni tumba el guardado. */
  private notify(
    meeting: Parameters<typeof invitedWhere>[0] & { id: string },
    type: "ACTION_REQUIRED" | "WARNING",
    title: string,
    message: string,
  ) {
    const send = async () => {
      const users = await this.prisma.user.findMany({
        where: {
          status: "ACTIVE",
          guardian: {
            students: {
              some: {
                student: { enrollments: { some: invitedWhere(meeting) } },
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
            type,
            category: "NOTICE" as const,
            title,
            message,
            metadata: { type: "PARENT_MEETING", meetingId: meeting.id },
          },
        })),
      );
    };
    void send().catch((error) =>
      this.logger.error(
        `No se avisó la reunión ${meeting.id}: ${String(error)}`,
      ),
    );
  }

  // ───────────── Tutor ─────────────

  /** Reuniones desde hoy a las que está convocado, con su respuesta. */
  async mine(user: AuthenticatedUser) {
    const guardian = await this.prisma.guardian.findFirst({
      where: { user: { id: user.userId } },
      select: { id: true },
    });
    if (!guardian) return [];
    const [children, meetings] = await Promise.all([
      this.prisma.enrollment.findMany({
        where: {
          ...CURRENT_ENROLLMENT,
          student: { guardians: { some: { guardianId: guardian.id } } },
        },
        select: {
          classroomId: true,
          academicYearId: true,
          student: { select: { names: true } },
        },
      }),
      this.prisma.parentMeeting.findMany({
        where: {
          academicYear: { status: "ACTIVE" },
          date: { gte: fromIso(todayInBolivia()) },
        },
        include: {
          classrooms: { select: { classroomId: true } },
          replies: { where: { guardianId: guardian.id } },
        },
        orderBy: [{ date: "asc" }, { time: "asc" }],
      }),
    ]);
    return meetings.flatMap((m) => {
      const invited = new Set(m.classrooms.map((c) => c.classroomId));
      const mine = children.filter(
        (c) =>
          c.academicYearId === m.academicYearId &&
          (!m.byClassroom || invited.has(c.classroomId)),
      );
      if (mine.length === 0) return [];
      const cancelled = !!m.cancelledAt;
      return [
        {
          id: m.id,
          title: m.title,
          topics: m.topics,
          date: toIso(m.date),
          time: m.time,
          place: m.place,
          wholeSchool: !m.byClassroom,
          children: mine.map((c) => c.student.names.split(" ")[0]),
          cancelled,
          attending: m.replies[0]?.attending ?? null,
          comment: m.replies[0]?.comment ?? null,
          canReply: !cancelled && startsAt(m) > new Date(),
        },
      ];
    });
  }

  /** Puede cambiar de respuesta hasta que empiece la reunión. */
  async reply(id: string, dto: ReplyParentMeetingDto, user: AuthenticatedUser) {
    const meeting = await this.prisma.parentMeeting.findUnique({
      where: { id },
      include: { classrooms: { select: { classroomId: true } } },
    });
    const guardian =
      meeting &&
      (await this.prisma.guardian.findFirst({
        where: {
          user: { id: user.userId },
          students: {
            some: { student: { enrollments: { some: invitedWhere(meeting) } } },
          },
        },
        select: { id: true },
      }));
    if (!meeting || !guardian)
      throw new NotFoundException("No estás convocado a esta reunión.");
    if (meeting.cancelledAt)
      throw new BadRequestException("La reunión fue cancelada.");
    if (startsAt(meeting) <= new Date())
      throw new BadRequestException("La reunión ya empezó.");
    const answer = {
      attending: dto.attending,
      comment: dto.comment || null,
      answeredAt: new Date(),
    };
    await this.prisma.parentMeetingReply.upsert({
      where: {
        meetingId_guardianId: { meetingId: id, guardianId: guardian.id },
      },
      create: { meetingId: id, guardianId: guardian.id, ...answer },
      update: answer,
    });
    return { id, attending: dto.attending };
  }
}
