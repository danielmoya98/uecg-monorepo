import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from "@nestjs/common";
import type { AuthenticatedUser } from "../auth/interfaces/authenticated-user.interface";
import {
  CalendarSeasonsService,
  fromIso,
  todayInBolivia,
  toIso,
} from "../calendar-seasons/calendar-seasons.service";
import { holidayOn, holidaysBetween } from "../calendar-seasons/holidays";
import { CURRENT_ENROLLMENT } from "../common/account-standing";
import { assertGradeAccess, isGradePowerUser } from "../grades/grade-access";
import { PrismaService } from "../prisma/prisma.service";
import { dayLabel } from "../school-events/reminder-message";
import { SystemNotificationsService } from "../system-notifications/system-notifications.service";
import { agendaLabel } from "./agenda-due";
import type { CreateAgendaItemDto } from "./agenda.dto";

const DAY_MS = 86_400_000;

export interface AgendaEntry {
  id: string;
  date: string;
  /** ACTIVITY: entrega del cuaderno pedagógico. */
  kind: "EXAM" | "TASK" | "ACTIVITY" | "EVENT" | "HOLIDAY";
  title: string;
  subject: string | null;
  notes: string | null;
  time: string | null;
  /** Tarea que se entrega por la app: hasta cuándo, y si ya la entregó. */
  submitBy?: Date | null;
  submitted?: boolean;
}

/** Exámenes y tareas que anota el docente, y la agenda que ven el estudiante y su familia. */
@Injectable()
export class AgendaService {
  private readonly logger = new Logger(AgendaService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly seasons: CalendarSeasonsService,
    private readonly notifications: SystemNotificationsService,
  ) {}

  // ───────────── Docente ─────────────

  /** Lo que viene en una materia, y si este usuario puede anotar. */
  async forAssignment(teacherAssignmentId: string, user: AuthenticatedUser) {
    const assignment = await this.assignment(teacherAssignmentId);
    await assertGradeAccess(this.prisma, assignment, user, "read");
    const [canWrite, items] = await Promise.all([
      assertGradeAccess(this.prisma, assignment, user, "write").then(
        () => assignment.classroom.academicYear.status === "ACTIVE",
        () => false,
      ),
      this.prisma.agendaItem.findMany({
        where: {
          teacherAssignmentId,
          date: { gte: fromIso(todayInBolivia()) },
        },
        select: {
          id: true,
          kind: true,
          title: true,
          notes: true,
          date: true,
          submitBy: true,
        },
        orderBy: [{ date: "asc" }, { createdAt: "asc" }],
      }),
    ]);
    return {
      canWrite,
      isNotebookMode:
        assignment.classroom.academicYear.gradingMode ===
        "PEDAGOGICAL_NOTEBOOK",
      items: items.map((i) => ({ ...i, date: toIso(i.date) })),
    };
  }

  async create(
    teacherAssignmentId: string,
    dto: CreateAgendaItemDto,
    user: AuthenticatedUser,
  ) {
    const assignment = await this.assignment(teacherAssignmentId);
    await assertGradeAccess(this.prisma, assignment, user, "write");
    const year = assignment.classroom.academicYear;
    if (year.status !== "ACTIVE")
      throw new BadRequestException("Solo se anota en la gestión activa.");
    if (dto.submitTime && dto.kind !== "TASK")
      throw new BadRequestException("Solo las tareas se entregan por la app.");
    const date = await this.classDay(dto.date, year);
    const submitBy = dto.submitTime
      ? new Date(`${dto.date}T${dto.submitTime}:00-04:00`)
      : null;
    if (submitBy && submitBy <= new Date())
      throw new BadRequestException("La hora límite ya pasó.");

    const item = await this.prisma.agendaItem.create({
      data: {
        teacherAssignmentId,
        kind: dto.kind,
        title: dto.title,
        notes: dto.notes || null,
        date,
        createdById: user.userId,
        submitBy,
        acceptsLate: !!submitBy && !!dto.acceptsLate,
      },
      select: { id: true },
    });
    // El aviso no demora ni tumba el guardado.
    void this.announce(assignment, dto, date).catch((error) =>
      this.logger.error(`No se avisó la agenda ${item.id}: ${String(error)}`),
    );
    return item;
  }

  async remove(id: string, user: AuthenticatedUser) {
    const item = await this.prisma.agendaItem.findUnique({
      where: { id },
      select: { teacherAssignment: { select: { id: true, teacherId: true } } },
    });
    if (!item) throw new NotFoundException("Ya no está en la agenda.");
    await assertGradeAccess(this.prisma, item.teacherAssignment, user, "write");
    // Lo que los estudiantes ya entregaron no se borra desde aquí.
    const { count } = await this.prisma.agendaItem.deleteMany({
      where: { id, submissions: { none: {} } },
    });
    if (!count)
      throw new ConflictException(
        "Ya hay estudiantes que entregaron esta tarea: no se puede quitar.",
      );
    return { id };
  }

  private async assignment(id: string) {
    const assignment = await this.prisma.teacherAssignment.findUnique({
      where: { id },
      select: {
        id: true,
        teacherId: true,
        classroomId: true,
        subject: { select: { name: true } },
        classroom: {
          select: {
            academicYear: {
              select: {
                id: true,
                status: true,
                endDate: true,
                gradingMode: true,
              },
            },
          },
        },
      },
    });
    if (!assignment)
      throw new NotFoundException("Asignación docente no encontrada.");
    return assignment;
  }

  /** Un día real, desde hoy hasta el fin de la gestión y con clases. */
  private async classDay(iso: string, year: { id: string; endDate: Date }) {
    const date = fromIso(iso);
    // Un 31 de abril pasa el formato, pero no existe.
    if (Number.isNaN(date.getTime()) || toIso(date) !== iso)
      throw new BadRequestException("La fecha no es válida.");
    if (iso < todayInBolivia())
      throw new BadRequestException("La fecha ya pasó.");
    if (date > year.endDate)
      throw new BadRequestException(
        "La fecha es posterior al fin de la gestión.",
      );
    const [holiday, season] = await Promise.all([
      holidayOn(this.prisma, date, year.id),
      this.seasons.forDay(iso),
    ]);
    const reason = holiday?.name ?? season.closure()?.name;
    if (reason)
      throw new BadRequestException(`Ese día no hay clases: ${reason}.`);
    return date;
  }

  /** Avisa al curso. Si es para hoy o mañana, también a los tutores: el recordatorio pudo haber salido ya. */
  private async announce(
    {
      classroomId,
      subject,
    }: { classroomId: string; subject: { name: string } },
    { kind, title, submitTime }: CreateAgendaItemDto,
    date: Date,
  ) {
    const enrolled = {
      enrollments: { some: { classroomId, ...CURRENT_ENROLLMENT } },
    };
    const soon = date.getTime() <= fromIso(todayInBolivia()).getTime() + DAY_MS;
    const users = await this.prisma.user.findMany({
      where: {
        status: "ACTIVE",
        OR: [
          { student: enrolled },
          ...(soon
            ? [{ guardian: { students: { some: { student: enrolled } } } }]
            : []),
        ],
      },
      select: { id: true },
    });
    await this.notifications.createInBatches(
      users.map(({ id }) => ({
        userId: id,
        dto: {
          type: "INFO" as const,
          category: "ACADEMIC" as const,
          title: agendaLabel(kind, subject.name),
          message: submitTime
            ? `${title}: se entrega por la app hasta el ${dayLabel(date)}, ${submitTime}.`
            : `${title}: ${dayLabel(date)}.`,
          metadata: { type: "AGENDA_ITEM" },
        },
      })),
    );
  }

  // ───────────── Estudiante y familia ─────────────

  async mine(user: AuthenticatedUser) {
    const student = await this.prisma.student.findFirst({
      where: { user: { id: user.userId } },
      select: { id: true },
    });
    if (!student)
      throw new NotFoundException(
        "No se encontró un registro de estudiante vinculado a tu usuario.",
      );
    return this.upcoming(student.id);
  }

  async forStudent(studentId: string, user: AuthenticatedUser) {
    if (!isGradePowerUser(user)) {
      const link = await this.prisma.studentGuardian.findFirst({
        where: { studentId, guardian: { user: { id: user.userId } } },
        select: { studentId: true },
      });
      if (!link)
        throw new ForbiddenException(
          "No tienes vinculación familiar registrada con este estudiante.",
        );
    }
    return this.upcoming(studentId);
  }

  /** Desde hoy: exámenes, tareas y entregas del curso, eventos para familias y feriados. */
  private async upcoming(studentId: string): Promise<AgendaEntry[]> {
    const enrollment = await this.prisma.enrollment.findFirst({
      where: { studentId, ...CURRENT_ENROLLMENT },
      select: {
        id: true,
        classroomId: true,
        academicYear: { select: { id: true, startDate: true, endDate: true } },
      },
    });
    if (!enrollment) return [];
    const { classroomId, academicYear: year } = enrollment;
    const today = fromIso(todayInBolivia());
    const teacherAssignment = { classroomId };
    const subject = {
      select: { subject: { select: { name: true } } },
    } as const;

    const [agenda, activities, events, holidays] = await Promise.all([
      this.prisma.agendaItem.findMany({
        where: { teacherAssignment, date: { gte: today } },
        include: {
          teacherAssignment: subject,
          submissions: {
            where: { enrollmentId: enrollment.id },
            select: { id: true },
          },
        },
      }),
      this.prisma.continuousAssessmentItem.findMany({
        where: {
          teacherAssignment,
          kind: "ACTIVITY",
          dueDate: { gte: today },
          scores: { none: { enrollmentId: enrollment.id } },
        },
        include: { teacherAssignment: subject },
      }),
      this.prisma.schoolEvent.findMany({
        where: {
          academicYearId: year.id,
          date: { gte: today },
          audience: { not: "TEACHERS" },
        },
      }),
      holidaysBetween(
        this.prisma,
        today > year.startDate ? today : year.startDate,
        year.endDate,
        year.id,
      ),
    ]);

    const entry = (
      kind: AgendaEntry["kind"],
      item: { id: string; date: Date; title: string },
      extra: Partial<AgendaEntry> = {},
    ): AgendaEntry => ({
      id: item.id,
      date: toIso(item.date),
      kind,
      title: item.title,
      subject: null,
      notes: null,
      time: null,
      ...extra,
    });
    // Dentro del mismo día, primero lo que hay que preparar.
    return [
      ...agenda.map((i) =>
        entry(i.kind as "EXAM" | "TASK", i, {
          subject: i.teacherAssignment.subject.name,
          notes: i.notes,
          submitBy: i.submitBy,
          submitted: i.submissions.length > 0,
        }),
      ),
      ...activities.map((i) =>
        entry(
          "ACTIVITY",
          { id: i.id, title: i.title, date: i.dueDate! },
          { subject: i.teacherAssignment.subject.name, notes: i.description },
        ),
      ),
      ...events.map((e) =>
        entry("EVENT", { ...e, title: e.name }, { time: e.time }),
      ),
      ...holidays
        .filter((h) => ![0, 6].includes(h.date.getUTCDay()))
        .map((h) => entry("HOLIDAY", { ...h, title: h.name })),
    ].sort((a, b) => a.date.localeCompare(b.date));
  }
}
