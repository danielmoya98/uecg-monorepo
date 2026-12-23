import { Injectable, Logger } from "@nestjs/common";
import { Cron } from "@nestjs/schedule";
import {
  NotificationCategory,
  type SchoolEventAudience,
  type Shift,
  SystemNotificationType,
} from "../../prisma/generated/client";
import {
  CalendarSeasonsService,
  fromIso,
  todayInBolivia,
} from "../calendar-seasons/calendar-seasons.service";
import { holidayOn } from "../calendar-seasons/holidays";
import { dueOn } from "../agenda/agenda-due";
import {
  activeMemberWhere,
  CURRENT_ENROLLMENT,
} from "../common/account-standing";
import { minutesSince } from "../common/bolivia-time";
import { invitedWhere } from "../parent-meetings/meeting-families";
import { PrismaService } from "../prisma/prisma.service";
import { SystemNotificationsService } from "../system-notifications/system-notifications.service";
import {
  dayLabel,
  reminderMessage,
  type ReminderItem,
} from "./reminder-message";

const SETTINGS_ID = "default";
const DAY_MS = 86_400_000;
/** Si el servidor estaba apagado a la hora elegida, todavía se envía hasta 2 horas después. */
const LATE_MINUTES = 120;

const FAMILY_ROLES = ["PADRE", "ESTUDIANTE"];
const TEACHER_ROLES = ["DOCENTE", "DIRECTOR"];
const isFor = (audience: SchoolEventAudience, role: string) =>
  audience === "ALL" ||
  (audience === "FAMILIES" ? FAMILY_ROLES : TEACHER_ROLES).includes(role);

const TRIMESTERS = {
  PRIMER_TRIMESTRE: "el primer trimestre",
  SEGUNDO_TRIMESTRE: "el segundo trimestre",
  TERCER_TRIMESTRE: "el tercer trimestre",
};
const SHIFTS: Record<Shift, string> = {
  MANANA: "turno mañana",
  TARDE: "turno tarde",
  NOCHE: "turno noche",
};

const ENROLLED = {
  where: CURRENT_ENROLLMENT,
  select: { id: true, classroomId: true },
};

/**
 * Avisa la víspera lo que trae el calendario (eventos, feriados, descansos y cierres de
 * trimestre) y, a cada familia, los exámenes y entregas de su curso. Todo en un solo aviso.
 */
@Injectable()
export class EventRemindersService {
  private readonly logger = new Logger(EventRemindersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly seasons: CalendarSeasonsService,
    private readonly notifications: SystemNotificationsService,
  ) {}

  private settings() {
    return this.prisma.eventReminderSettings.upsert({
      where: { id: SETTINGS_ID },
      create: { id: SETTINGS_ID },
      update: {},
    });
  }

  /** Ajustes y lo que se avisaría hoy sobre mañana. */
  async get() {
    const [{ enabled, time }, { date, items }] = await Promise.all([
      this.settings(),
      this.tomorrow(),
    ]);
    return { enabled, time, preview: reminderMessage(date, items) };
  }

  async updateSettings(data: { enabled?: boolean; time?: string }) {
    await this.settings();
    await this.prisma.eventReminderSettings.update({
      where: { id: SETTINGS_ID },
      data: { enabled: data.enabled, time: data.time },
    });
    return this.get();
  }

  /** Devuelve cuántas personas recibieron el recordatorio. */
  @Cron("*/5 11-22 * * *", { timeZone: "America/La_Paz" })
  async sendWhenDue(): Promise<number> {
    try {
      const settings = await this.settings();
      const late = minutesSince(settings.time);
      if (!settings.enabled || late < 0 || late > LATE_MINUTES) return 0;

      // Se reserva el día antes de enviar: nunca sale dos veces, aunque la API se reinicie.
      const today = fromIso(todayInBolivia());
      const { count } = await this.prisma.eventReminderSettings.updateMany({
        where: {
          id: SETTINGS_ID,
          OR: [{ lastSentOn: null }, { lastSentOn: { lt: today } }],
        },
        data: { lastSentOn: today },
      });
      if (count === 0) return 0;

      let notices: Awaited<ReturnType<EventRemindersService["notices"]>>;
      try {
        notices = await this.notices();
      } catch (error) {
        // Sin calcular no se envió nada: se intenta otra vez en 5 minutos.
        await this.prisma.eventReminderSettings.update({
          where: { id: SETTINGS_ID },
          data: { lastSentOn: settings.lastSentOn },
        });
        throw error;
      }
      return await this.notifications.createInBatches(notices);
    } catch (error) {
      this.logger.error(`No se envió el recordatorio: ${String(error)}`);
      return 0;
    }
  }

  /** Un aviso por persona, con lo que le toca según su rol. */
  private async notices() {
    const { date, items, yearId } = await this.tomorrow();
    const due = yearId ? await dueOn(this.prisma, yearId, date) : [];
    const meetings = yearId ? await this.meetingsOn(yearId, date) : [];
    if (items.length === 0 && due.length === 0 && meetings.length === 0)
      return [];
    // Egresados y tutores sin hijos inscritos ya no reciben avisos nuevos.
    const users = await this.prisma.user.findMany({
      where: {
        status: "ACTIVE",
        OR: [
          { role: { name: { notIn: FAMILY_ROLES } } },
          ...FAMILY_ROLES.map((name) => ({
            role: { name },
            ...activeMemberWhere(name),
          })),
        ],
      },
      select: {
        id: true,
        role: { select: { name: true } },
        student: { select: { enrollments: ENROLLED } },
        guardian: {
          select: {
            id: true,
            students: {
              select: {
                student: { select: { names: true, enrollments: ENROLLED } },
              },
            },
          },
        },
      },
    });
    const dueFor = (
      enrollments: { id: string; classroomId: string }[] = [],
      names?: string,
    ): ReminderItem[] =>
      due
        .filter((d) =>
          enrollments.some(
            (e) => e.classroomId === d.classroomId && !d.done.has(e.id),
          ),
        )
        .map((d) => {
          const short = names ? `${names.split(" ")[0]}: ${d.label}` : d.label;
          return {
            audience: "FAMILIES",
            title: `Mañana: ${short}`,
            short,
            info: d.title,
          };
        });
    return users.flatMap(({ id, role, student, guardian }) => {
      const text = reminderMessage(date, [
        ...items.filter((i) => isFor(i.audience, role.name)),
        ...dueFor(student?.enrollments),
        ...(guardian?.students ?? []).flatMap(({ student: child }) =>
          dueFor(child.enrollments, child.names),
        ),
        ...(guardian
          ? meetings.filter((m) => m.guardians.has(guardian.id))
          : []
        ).map((m) => m.item),
      ]);
      if (!text) return [];
      return [
        {
          userId: id,
          dto: {
            ...text,
            type: SystemNotificationType.INFO,
            category: NotificationCategory.NOTICE,
            metadata: { type: "EVENT_REMINDER" },
          },
        },
      ];
    });
  }

  /** Reuniones de padres de ese día y a qué tutores recordarlas: no a quien avisó que no irá. */
  private async meetingsOn(academicYearId: string, date: Date) {
    const meetings = await this.prisma.parentMeeting.findMany({
      where: { academicYearId, date, cancelledAt: null },
      include: {
        classrooms: { select: { classroomId: true } },
        replies: { where: { attending: false }, select: { guardianId: true } },
      },
      orderBy: { time: "asc" },
    });
    return Promise.all(
      meetings.map(async (m) => {
        const declined = m.replies.map((r) => r.guardianId);
        const invited = await this.prisma.guardian.findMany({
          where: {
            id: { notIn: declined },
            students: {
              some: { student: { enrollments: { some: invitedWhere(m) } } },
            },
          },
          select: { id: true },
        });
        const item: ReminderItem = {
          audience: "FAMILIES",
          title: `Mañana: reunión de padres, ${m.title}`,
          short: `Reunión de padres: ${m.title}`,
          info: `${m.time}, ${m.place}`,
        };
        return { guardians: new Set(invited.map((g) => g.id)), item };
      }),
    );
  }

  private async tomorrow(): Promise<{
    date: Date;
    items: ReminderItem[];
    yearId?: string;
  }> {
    const date = new Date(fromIso(todayInBolivia()).getTime() + DAY_MS);
    const year = await this.prisma.academicYear.findFirst({
      where: { status: "ACTIVE" },
      select: { id: true, startDate: true, endDate: true },
    });
    if (!year) return { date, items: [] };

    const [events, holiday, starting, day, trimester] = await Promise.all([
      this.prisma.schoolEvent.findMany({
        where: { academicYearId: year.id, date },
        orderBy: { time: "asc" },
      }),
      holidayOn(this.prisma, date, year.id),
      this.prisma.calendarSeason.findMany({
        where: { academicYearId: year.id, startDate: date },
        orderBy: { type: "asc" },
      }),
      this.seasons.forDay(date),
      this.prisma.trimester.findFirst({
        where: { academicYearId: year.id, endDate: date },
        select: { name: true },
      }),
    ]);

    const items: ReminderItem[] = [];
    const add = (short: string, info?: string | null, audience = "ALL") =>
      items.push({
        audience: audience as SchoolEventAudience,
        title: `Mañana ${short.charAt(0).toLowerCase()}${short.slice(1)}`,
        short,
        info,
      });

    const inYear = date >= year.startDate && date <= year.endDate;
    const weekend = [0, 6].includes(date.getUTCDay());
    if (date.getTime() === year.startDate.getTime()) add("Empiezan las clases");
    for (const s of starting) {
      const until = !s.endDate
        ? "hasta nuevo aviso"
        : s.endDate > s.startDate
          ? `hasta el ${dayLabel(s.endDate)}`
          : null;
      const info = [s.name, s.shift && SHIFTS[s.shift], until]
        .filter(Boolean)
        .join(", ");
      add(
        {
          PEDAGOGICAL_BREAK: "Empieza el descanso pedagógico",
          WINTER_SCHEDULE: "Empieza el horario de invierno",
          CLASS_SUSPENSION: "Se suspenden las clases",
        }[s.type],
        info,
      );
    }
    // Dentro de un descanso, o en fin de semana, un feriado no cambia nada.
    if (holiday && inYear && !weekend && !day.closure())
      add("No hay clases", holiday.name);
    if (trimester)
      add(`Termina ${TRIMESTERS[trimester.name]}`, null, "TEACHERS");
    for (const e of events)
      items.push({
        audience: e.audience,
        title: `Mañana: ${e.name}`,
        short: e.name,
        info: e.time,
      });
    return { date, items, yearId: year.id };
  }
}
