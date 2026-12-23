import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import type { AuthenticatedUser } from "../auth/interfaces/authenticated-user.interface";
import {
  fromIso,
  todayInBolivia,
} from "../calendar-seasons/calendar-seasons.service";
import { CURRENT_ENROLLMENT } from "../common/account-standing";
import { EncryptionService } from "../common/services/encryption.service";
import { toWhatsAppNumber } from "../data-updates/services/channel-resolver.service";
import {
  ABSENCE_WINDOW_DAYS,
  failingSubjects,
  scoresBySubject,
} from "../early-alerts/alert-rules";
import {
  EarlyAlertsService,
  GRADE_SELECT,
} from "../early-alerts/early-alerts.service";
import { PERSON, startsAt } from "../parent-meetings/meeting-families";
import { PrismaService } from "../prisma/prisma.service";
import { dayLabel } from "../school-events/reminder-message";
import {
  fill,
  KINDS,
  type MessageKind,
  TEMPLATES,
  unknownVariables,
} from "./templates";
import type { WhatsappDraftsQueryDto } from "./whatsapp-messages.dto";

const DAY_MS = 86_400_000;
const BOLIVIA_OFFSET_MS = 4 * 3_600_000;

/** Datos propios de un mensaje, o por qué ahora no se puede usar. */
type Facts = Record<string, string> | { missing: string };

const capital = (s: string) => s.charAt(0) + s.slice(1).toLowerCase();
const naturalName = (p: {
  names: string;
  lastNamePaterno: string | null;
  lastNameMaterno: string | null;
}) => [p.names, p.lastNamePaterno, p.lastNameMaterno].filter(Boolean).join(" ");
const listed = (items: string[]) =>
  items.length < 2
    ? items.join("")
    : `${items.slice(0, -1).join(", ")} y ${items.at(-1)}`;

/**
 * Mensajes de WhatsApp ya escritos. El sistema no envía nada: el panel abre WhatsApp con el texto
 * y lo manda la persona. No se guarda a quién se escribió.
 */
@Injectable()
export class WhatsappMessagesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly encryption: EncryptionService,
    private readonly alerts: EarlyAlertsService,
  ) {}

  async templates() {
    const saved = new Map(
      (await this.prisma.whatsappTemplate.findMany()).map((t) => [
        t.kind,
        t.body,
      ]),
    );
    return KINDS.map((kind) => {
      const { body: original, ...rest } = TEMPLATES[kind];
      return { kind, ...rest, original, body: saved.get(kind) ?? original };
    });
  }

  /** Guardar el texto original quita el cambio: así, si el original mejora, se recibe. */
  async updateTemplate(kind: string, body: string) {
    if (!KINDS.includes(kind as MessageKind))
      throw new NotFoundException("Ese mensaje no existe.");
    const unknown = unknownVariables(kind as MessageKind, body);
    if (unknown.length)
      throw new BadRequestException(
        `Este mensaje no puede llenar ${listed(unknown)}. Usa solo los datos de la lista.`,
      );
    if (body === TEMPLATES[kind as MessageKind].body.trim())
      await this.prisma.whatsappTemplate.deleteMany({ where: { kind } });
    else
      await this.prisma.whatsappTemplate.upsert({
        where: { kind },
        create: { kind, body },
        update: { body },
      });
    return { kind, body };
  }

  /** Tutores del estudiante y cada mensaje con sus datos; solo queda `{tutor}` por llenar. */
  async drafts(
    studentId: string,
    { citationId, meetingId }: WhatsappDraftsQueryDto,
    user: AuthenticatedUser,
  ) {
    const enrollment = await this.prisma.enrollment.findFirst({
      where: { ...CURRENT_ENROLLMENT, studentId },
      select: {
        id: true,
        classroomId: true,
        academicYearId: true,
        classroom: { select: { level: true, grade: true, section: true } },
        student: {
          select: {
            ...PERSON,
            guardians: {
              orderBy: { relationship: "asc" },
              select: {
                relationship: true,
                guardian: {
                  select: {
                    id: true,
                    ...PERSON,
                    phone: true,
                    user: { select: { status: true } },
                  },
                },
              },
            },
          },
        },
      },
    });
    if (!enrollment)
      throw new NotFoundException(
        "El estudiante no está inscrito en la gestión vigente.",
      );
    const { classroom, student } = enrollment;
    // Cada quien usa solo los mensajes con datos que su rol ya puede consultar.
    const sources = this.alerts.sources(user);
    const none = Promise.resolve(null);
    const [templates, school, citation, meeting, absences, grades] =
      await Promise.all([
        this.templates(),
        this.prisma.institution.findFirst({ select: { name: true } }),
        sources.conduct ? this.citation(studentId, citationId) : none,
        this.meeting(enrollment, meetingId),
        sources.attendance ? this.absences(enrollment.id) : none,
        sources.grades && classroom.level !== "INICIAL"
          ? this.grades(enrollment.id)
          : none,
      ]);
    const facts: Record<MessageKind, Facts | null> = {
      CITATION: citation,
      MEETING: meeting,
      ABSENCES: absences,
      GRADES: grades,
      FREE: {},
    };
    const common = {
      estudiante: naturalName(student),
      curso: `${capital(classroom.grade)} "${classroom.section}" de ${capital(classroom.level)}`,
      colegio: school?.name ?? "Unidad Educativa",
    };
    return {
      guardians: student.guardians.map(({ relationship, guardian: g }) => {
        const phone = g.phone ? this.encryption.decrypt(g.phone) : null;
        return {
          id: g.id,
          fullName: naturalName(g),
          relationship,
          phone,
          /** Listo para `wa.me`; `null` si no hay número o no sirve. */
          whatsapp: toWhatsAppNumber(phone),
          hasApp: g.user?.status === "ACTIVE",
        };
      }),
      messages: templates.flatMap(({ kind, label, body }) => {
        const own = facts[kind];
        if (!own) return [];
        const missing = "missing" in own ? own.missing : null;
        return [
          {
            kind,
            label,
            missing,
            text: missing
              ? null
              : fill(body, { ...common, ...(own as Record<string, string>) }),
          },
        ];
      }),
    };
  }

  private async citation(studentId: string, id?: string): Promise<Facts> {
    const c = await this.prisma.parentCitation.findFirst({
      where: {
        ...(id && { id }),
        studentId,
        status: { in: ["PENDING", "NOTIFIED", "CONFIRMED_BY_PARENT"] },
        scheduledDate: { gt: new Date() },
      },
      orderBy: { scheduledDate: "asc" },
    });
    if (!c) return { missing: "No tiene citaciones próximas." };
    const local = new Date(c.scheduledDate.getTime() - BOLIVIA_OFFSET_MS);
    return {
      motivo: c.title,
      fecha: dayLabel(local),
      hora: local.toISOString().slice(11, 16),
      lugar: c.location,
    };
  }

  private async meeting(
    e: { classroomId: string; academicYearId: string },
    id?: string,
  ): Promise<Facts> {
    const meetings = await this.prisma.parentMeeting.findMany({
      where: {
        ...(id && { id }),
        academicYearId: e.academicYearId,
        cancelledAt: null,
        date: { gte: fromIso(todayInBolivia()) },
        OR: [
          { byClassroom: false },
          { classrooms: { some: { classroomId: e.classroomId } } },
        ],
      },
      orderBy: [{ date: "asc" }, { time: "asc" }],
    });
    const m = meetings.find((x) => startsAt(x) > new Date());
    if (!m) return { missing: "Su curso no tiene reuniones próximas." };
    return {
      motivo: m.title,
      fecha: dayLabel(m.date),
      hora: m.time,
      lugar: m.place,
    };
  }

  private async absences(enrollmentId: string): Promise<Facts> {
    const after = new Date(
      fromIso(todayInBolivia()).getTime() - ABSENCE_WINDOW_DAYS * DAY_MS,
    );
    const all = await this.alerts.attendanceDays({ id: enrollmentId }, after);
    const days = (all.get(enrollmentId) ?? [])
      .filter((d) => d.status === "ABSENT")
      .map((d) => d.day);
    if (!days.length)
      return {
        missing: "No tiene faltas sin justificar en los últimos 30 días.",
      };
    return {
      faltas:
        days.length === 1 ? "1 día de falta" : `${days.length} días de falta`,
      fechas: listed(days.map((d) => `${d.slice(8)}/${d.slice(5, 7)}`)),
    };
  }

  /** Solo notas publicadas: son las que el tutor ya puede ver en la app. */
  private async grades(enrollmentId: string): Promise<Facts> {
    const rows = await this.prisma.grade.findMany({
      where: { enrollmentId, status: { not: "DRAFT" } },
      select: GRADE_SELECT,
    });
    const failing = failingSubjects(
      scoresBySubject(
        rows.map((g) => ({
          ...g,
          subject: g.teacherAssignment.subject.name,
          trimester: g.trimester.order,
        })),
      ),
    );
    if (!failing.length)
      return { missing: "No tiene notas publicadas menores a 51." };
    return {
      materias: listed(failing.map((s) => `${s.subject} (${s.score})`)),
    };
  }
}
