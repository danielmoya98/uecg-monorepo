import { Injectable, Logger } from "@nestjs/common";
import { Cron } from "@nestjs/schedule";
import {
  NotificationCategory,
  SystemNotificationType,
} from "../../prisma/generated/client";
import { classifyDay, type DayRecord } from "../attendance/day-status";
import {
  fromIso,
  todayInBolivia,
} from "../calendar-seasons/calendar-seasons.service";
import {
  activeMemberWhere,
  CURRENT_ENROLLMENT,
} from "../common/account-standing";
import { minutesSince } from "../common/bolivia-time";
import { PrismaService } from "../prisma/prisma.service";
import { SystemNotificationsService } from "../system-notifications/system-notifications.service";
import { weeklyMessage, type ChildWeek } from "./weekly-message";

const SETTINGS_ID = "default";
const DAY_MS = 86_400_000;
/** Si el servidor estaba apagado a la hora elegida, todavía se envía hasta 2 horas después. */
const LATE_MINUTES = 120;
/** Avisos que salen a la vez, para no saturar la base ni Firebase. */
const BATCH = 20;

const GUARDIANS = {
  status: "ACTIVE" as const,
  role: { name: "PADRE" },
  ...activeMemberWhere("PADRE"),
};
const isVisible = (scores: unknown) =>
  ["PUBLISHED", "LOCKED"].includes(
    (scores as { status?: string } | null)?.status ?? "",
  );

/** Un aviso por semana a cada tutor: faltas y notas nuevas de cada hijo. */
@Injectable()
export class WeeklyDigestService {
  private readonly logger = new Logger(WeeklyDigestService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: SystemNotificationsService,
  ) {}

  private settings() {
    return this.prisma.weeklyDigestSettings.upsert({
      where: { id: SETTINGS_ID },
      create: { id: SETTINGS_ID },
      update: {},
    });
  }

  /** Ajustes del colegio y a cuántas cuentas de tutores llega. */
  async get() {
    const [{ enabled, weekday, time }, recipients, optedOut] =
      await Promise.all([
        this.settings(),
        this.prisma.user.count({
          where: { ...GUARDIANS, weeklyDigestOptOut: null },
        }),
        this.prisma.user.count({
          where: { ...GUARDIANS, weeklyDigestOptOut: { isNot: null } },
        }),
      ]);
    return { enabled, weekday, time, recipients, optedOut };
  }

  async updateSettings(data: {
    enabled?: boolean;
    weekday?: number;
    time?: string;
  }) {
    await this.settings();
    await this.prisma.weeklyDigestSettings.update({
      where: { id: SETTINGS_ID },
      data: { enabled: data.enabled, weekday: data.weekday, time: data.time },
    });
    return this.get();
  }

  /** Lo que eligió el tutor en la app, y cuándo lo envía el colegio. */
  async getMine(userId: string) {
    const [school, optOut] = await Promise.all([
      this.settings(),
      this.prisma.weeklyDigestOptOut.findUnique({ where: { userId } }),
    ]);
    return {
      enabled: !optOut,
      schoolEnabled: school.enabled,
      weekday: school.weekday,
      time: school.time,
    };
  }

  async setMine(userId: string, enabled: boolean) {
    if (enabled)
      await this.prisma.weeklyDigestOptOut.deleteMany({ where: { userId } });
    else
      await this.prisma.weeklyDigestOptOut.upsert({
        where: { userId },
        create: { userId },
        update: {},
      });
    return this.getMine(userId);
  }

  /** Devuelve cuántos tutores recibieron el resumen. */
  @Cron("*/5 14-22 * * 0,5,6", { timeZone: "America/La_Paz" })
  async sendWhenDue(): Promise<number> {
    try {
      const settings = await this.settings();
      const today = fromIso(todayInBolivia());
      const late = minutesSince(settings.time);
      if (
        !settings.enabled ||
        settings.weekday !== today.getUTCDay() ||
        late < 0 ||
        late > LATE_MINUTES
      )
        return 0;

      // Se reserva la semana antes de enviar: sale una vez, aunque la API se reinicie o cambien el día.
      const now = new Date();
      const monday = new Date(
        today.getTime() - ((today.getUTCDay() + 6) % 7) * DAY_MS,
      );
      const mondayInBolivia = new Date(monday.getTime() + 4 * 3_600_000);
      const { count } = await this.prisma.weeklyDigestSettings.updateMany({
        where: {
          id: SETTINGS_ID,
          OR: [{ lastSentAt: null }, { lastSentAt: { lt: mondayInBolivia } }],
        },
        data: { lastSentAt: now },
      });
      if (count === 0) return 0;

      // Las notas cuentan desde el resumen anterior, para que ninguna se pierda ni se repita.
      const last = settings.lastSentAt;
      const since =
        last && now.getTime() - last.getTime() <= 14 * DAY_MS
          ? last
          : new Date(now.getTime() - 7 * DAY_MS);

      let messages: { userId: string; message: string }[];
      try {
        messages = await this.build({ monday, today, since, until: now });
      } catch (error) {
        // Sin calcular no se envió nada: se intenta otra vez en 5 minutos.
        await this.prisma.weeklyDigestSettings.update({
          where: { id: SETTINGS_ID },
          data: { lastSentAt: last },
        });
        throw error;
      }

      let sent = 0;
      for (let i = 0; i < messages.length; i += BATCH) {
        const results = await Promise.allSettled(
          messages.slice(i, i + BATCH).map(({ userId, message }) =>
            this.notifications.createNotification(userId, {
              type: SystemNotificationType.INFO,
              category: NotificationCategory.ACADEMIC,
              title: "Resumen de la semana",
              message,
              metadata: { type: "WEEKLY_DIGEST" },
            }),
          ),
        );
        sent += results.filter((r) => r.status === "fulfilled").length;
      }
      if (sent < messages.length)
        this.logger.warn(
          `Resumen semanal: ${messages.length - sent} avisos no salieron`,
        );
      return sent;
    } catch (error) {
      this.logger.error(`No se envió el resumen semanal: ${String(error)}`);
      return 0;
    }
  }

  private async build(range: {
    monday: Date;
    today: Date;
    since: Date;
    until: Date;
  }) {
    const guardians = await this.prisma.user.findMany({
      where: { ...GUARDIANS, weeklyDigestOptOut: null },
      select: {
        id: true,
        guardian: {
          select: {
            students: {
              select: {
                student: {
                  select: {
                    names: true,
                    enrollments: {
                      where: CURRENT_ENROLLMENT,
                      select: { id: true },
                      take: 1,
                    },
                  },
                },
              },
            },
          },
        },
      },
    });
    const childrenOf = (g: (typeof guardians)[number]) =>
      (g.guardian?.students ?? []).flatMap(({ student }) =>
        student.enrollments.map((e) => ({ id: e.id, names: student.names })),
      );
    const enrollmentId = {
      in: [
        ...new Set(guardians.flatMap((g) => childrenOf(g).map((c) => c.id))),
      ],
    };
    if (enrollmentId.in.length === 0) return [];

    const createdAt = { gte: range.since, lt: range.until };
    const [records, scores, published] = await Promise.all([
      this.prisma.attendanceRecord.findMany({
        where: { enrollmentId, date: { gte: range.monday, lte: range.today } },
        select: {
          enrollmentId: true,
          date: true,
          status: true,
          classPeriod: { select: { order: true } },
        },
      }),
      // Cuaderno pedagógico: solo las actividades, que son las que la familia ve en la app.
      this.prisma.continuousAssessmentScore.findMany({
        where: { enrollmentId, createdAt, item: { kind: "ACTIVITY" } },
        select: { enrollmentId: true, status: true },
      }),
      // Notas del trimestre que siguen publicadas y cambiaron en la semana.
      this.prisma.gradeAudit.findMany({
        where: {
          createdAt,
          grade: { enrollmentId, status: { in: ["PUBLISHED", "LOCKED"] } },
        },
        select: {
          gradeId: true,
          oldScores: true,
          newScores: true,
          grade: { select: { enrollmentId: true } },
        },
      }),
    ]);

    const days = new Map<string, Map<number, DayRecord[]>>();
    for (const r of records) {
      const byDay = days.get(r.enrollmentId) ?? new Map<number, DayRecord[]>();
      days.set(r.enrollmentId, byDay);
      const key = r.date.getTime();
      byDay.set(key, [
        ...(byDay.get(key) ?? []),
        { status: r.status, order: r.classPeriod.order },
      ]);
    }
    const newGrades = new Map<string, number>();
    const notDelivered = new Map<string, number>();
    const add = (map: Map<string, number>, id: string) =>
      map.set(id, (map.get(id) ?? 0) + 1);
    for (const s of scores) {
      if (s.status === "DELIVERED") add(newGrades, s.enrollmentId);
      else if (s.status === "NOT_DELIVERED") add(notDelivered, s.enrollmentId);
    }
    // Una corrección de una nota que ya se veía no es una nota nueva.
    const counted = new Set<string>();
    for (const a of published) {
      if (counted.has(a.gradeId)) continue;
      if (!isVisible(a.newScores) || isVisible(a.oldScores)) continue;
      counted.add(a.gradeId);
      add(newGrades, a.grade.enrollmentId);
    }

    return guardians.flatMap((g) => {
      const message = weeklyMessage(
        childrenOf(g).map(
          ({ id, names }): ChildWeek => ({
            names,
            days: [...(days.get(id)?.values() ?? [])].flatMap(
              (day) => classifyDay(day) ?? [],
            ),
            newGrades: newGrades.get(id) ?? 0,
            notDelivered: notDelivered.get(id) ?? 0,
          }),
        ),
      );
      return message ? [{ userId: g.id, message }] : [];
    });
  }
}
