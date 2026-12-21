const minutesOf = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

/** Minutos que pasaron hoy desde la hora «HH:mm» de Bolivia; negativo si aún no llega. */
export const minutesSince = (hhmm: string) =>
  minutesOf(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "America/La_Paz",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).format(new Date()),
  ) - minutesOf(hhmm);
