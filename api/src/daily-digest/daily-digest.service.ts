import { Injectable, Logger } from "@nestjs/common";
import { Cron } from "@nestjs/schedule";
import {
  NotificationCategory,
  SystemNotificationType,
} from "../../prisma/generated/client";
import { AttendanceTodayService } from "../attendance/attendance-today.service";
import { SystemPermissions } from "../auth/constants/permissions.constant";
import {
  fromIso,
  todayInBolivia,
} from "../calendar-seasons/calendar-seasons.service";
import { PrismaService } from "../prisma/prisma.service";
import { SystemNotificationsService } from "../system-notifications/system-notifications.service";
import { TeacherComplianceService } from "../teacher-compliance/teacher-compliance.service";
import { digestMessage } from "./digest-message";

const SETTINGS_ID = "default";
const DAY_MS = 86_400_000;
/** Si el servidor estaba apagado a la hora elegida, todavía se envía hasta 2 horas después. */
const LATE_MINUTES = 120;

const minutesOf = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};
const boliviaTime = () =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone: "America/La_Paz",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date());
/** Fechas «solo día», guardadas a las 00:00 UTC. */
const dayName = (date: Date, options: Intl.DateTimeFormatOptions) =>
  date.toLocaleDateString("es-BO", { ...options, timeZone: "UTC" });

/** Un aviso al final del día para Dirección: asistencia, docentes que no pasaron lista y citaciones. */
@Injectable()
export class DailyDigestService {
  private readonly logger = new Logger(DailyDigestService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly attendance: AttendanceTodayService,
    private readonly compliance: TeacherComplianceService,
    private readonly notifications: SystemNotificationsService,
  ) {}

  private settings() {
    return this.prisma.dailyDigestSettings.upsert({
      where: { id: SETTINGS_ID },
      create: { id: SETTINGS_ID },
      update: {},
    });
  }

  /** Ajustes y el texto que se enviaría ahora mismo. */
  async get() {
    const { enabled, time } = await this.settings();
    return { enabled, time, ...(await this.build()) };
  }

  async updateSettings(data: { enabled?: boolean; time?: string }) {
    await this.settings();
    const { enabled, time } = await this.prisma.dailyDigestSettings.update({
      where: { id: SETTINGS_ID },
      data: { enabled: data.enabled, time: data.time },
    });
    return { enabled, time };
  }

  @Cron("*/5 11-23 * * 1-5", { timeZone: "America/La_Paz" })
  async sendWhenDue(): Promise<boolean> {
    try {
      const settings = await this.settings();
      const late = minutesOf(boliviaTime()) - minutesOf(settings.time);
      if (!settings.enabled || late < 0 || late > LATE_MINUTES) return false;

      // Se reserva el día antes de enviar: nunca sale dos veces, aunque la API se reinicie.
      const today = fromIso(todayInBolivia());
      const { count } = await this.prisma.dailyDigestSettings.updateMany({
        where: {
          id: SETTINGS_ID,
          OR: [{ lastSentOn: null }, { lastSentOn: { lt: today } }],
        },
        data: { lastSentOn: today },
      });
      if (count === 0) return false;

      let digest: Awaited<ReturnType<DailyDigestService["build"]>>;
      try {
        digest = await this.build();
      } catch (error) {
        // Sin calcular no se envió nada: se intenta otra vez en 5 minutos.
        await this.prisma.dailyDigestSettings.update({
          where: { id: SETTINGS_ID },
          data: { lastSentOn: settings.lastSentOn },
        });
        throw error;
      }
      if (!digest.preview) return false;
      const { title, message, needsReview } = digest.preview;
      await this.notifications.notifyPermission(
        [SystemPermissions.MANAGE_ALL_TEACHER_ASSIGNMENT],
        {
          type: needsReview
            ? SystemNotificationType.WARNING
            : SystemNotificationType.INFO,
          category: NotificationCategory.ATTENDANCE,
          title,
          message,
          link: needsReview ? "/teacher-compliance" : "/attendance",
          metadata: { type: "DAILY_DIGEST" },
        },
      );
      return true;
    } catch (error) {
      this.logger.error(`No se envió el resumen diario: ${String(error)}`);
      return false;
    }
  }

  private async build() {
    const [attendance, compliance] = await Promise.all([
      this.attendance.getTodaySummary(),
      this.compliance.list(),
    ]);
    const noClasses =
      compliance.noClassesToday ??
      ("reason" in attendance ? attendance.reason : null);
    if (noClasses || !("students" in attendance) || !attendance.students)
      return { preview: null, noClasses: noClasses ?? "Sin clases" };

    const iso = todayInBolivia();
    const today = fromIso(iso);
    // El siguiente día hábil: el viernes se adelanta lo del lunes.
    const skip = today.getUTCDay() === 5 ? 3 : 1;
    const next = new Date(today.getTime() + skip * DAY_MS);
    const [citationsToday, citationsNext] = await Promise.all(
      [today, next].map((day) => {
        const start = new Date(day.getTime() + 4 * 3_600_000); // medianoche en Bolivia (UTC-4)
        return this.prisma.parentCitation.count({
          where: {
            status: { not: "CANCELLED" },
            scheduledDate: {
              gte: start,
              lt: new Date(start.getTime() + DAY_MS),
            },
          },
        });
      }),
    );
    const sum = (key: "todayMissed" | "todayExpected") =>
      compliance.teachers.reduce((n, t) => n + t.attendance[key], 0);
    const teachersMissing = compliance.teachers.filter(
      (t) => t.attendance.todayMissed > 0,
    ).length;
    return {
      noClasses: null,
      preview: {
        title: `Resumen del ${dayName(today, { weekday: "long", day: "numeric", month: "long" }).replace(",", "")}`,
        message: digestMessage({
          students: attendance.students,
          teachersMissing,
          classesMissing: sum("todayMissed"),
          classesExpected: sum("todayExpected"),
          citationsToday,
          citationsNext,
          nextDay:
            skip === 1 ? "mañana" : `el ${dayName(next, { weekday: "long" })}`,
        }),
        needsReview: teachersMissing > 0,
      },
    };
  }
}
