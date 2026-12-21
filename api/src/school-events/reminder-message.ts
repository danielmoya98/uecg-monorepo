import type { SchoolEventAudience } from "../../prisma/generated/client";

export interface ReminderItem {
  audience: SchoolEventAudience;
  /** Título cuando es lo único de mañana. */
  title: string;
  /** Cómo se nombra dentro de una lista. */
  short: string;
  /** Hora, motivo o hasta cuándo dura. */
  info?: string | null;
}

/** «jueves 4 de junio», de una fecha guardada a las 00:00 UTC. */
export function dayLabel(date: Date): string {
  const part = (options: Intl.DateTimeFormatOptions) =>
    date.toLocaleDateString("es-BO", { ...options, timeZone: "UTC" });
  return `${part({ weekday: "long" })} ${part({ day: "numeric", month: "long" })}`;
}

/** Un solo aviso con todo lo de mañana; `null` si no hay nada. */
export function reminderMessage(date: Date, items: ReminderItem[]) {
  if (items.length === 0) return null;
  const day = dayLabel(date);
  if (items.length > 1)
    return {
      title: `Mañana, ${day}`,
      message: items
        .map((i) => `• ${i.short}${i.info ? ` (${i.info})` : ""}`)
        .join("\n"),
    };
  const [{ title, info }] = items;
  const start = day.charAt(0).toUpperCase() + day.slice(1);
  return { title, message: `${start}${info ? `: ${info}` : ""}.` };
}
