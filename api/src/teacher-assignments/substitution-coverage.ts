/**
 * Utilidades de fechas para cruzar suplencias (rangos de días) con el horario
 * semanal (día de la semana). Todas las fechas son medianoche UTC, igual que
 * las columnas @db.Date de la base.
 */

/** "YYYY-MM-DD" → Date a medianoche UTC. */
export function utcDate(ymd: string): Date {
  return new Date(`${ymd.slice(0, 10)}T00:00:00.000Z`);
}

/** Fecha de cada día (1 = lunes … 7 = domingo) de la semana que contiene `today`. */
export function weekDates(today: string): Map<number, Date> {
  const d = utcDate(today);
  const js = d.getUTCDay();
  const dow = js === 0 ? 7 : js;
  const monday = d.getTime() - (dow - 1) * 86_400_000;
  const out = new Map<number, Date>();
  for (let i = 1; i <= 7; i++) out.set(i, new Date(monday + (i - 1) * 86_400_000));
  return out;
}

export interface SubstitutionRange {
  teacherAssignmentId: string;
  startDate: Date;
  endDate: Date;
}

/** Suplencia de esa materia que cubre la fecha dada, si hay. */
export function coveringOn<T extends SubstitutionRange>(
  subs: T[],
  teacherAssignmentId: string,
  date: Date | undefined,
): T | undefined {
  if (!date) return undefined;
  const t = date.getTime();
  return subs.find(
    (s) =>
      s.teacherAssignmentId === teacherAssignmentId &&
      s.startDate.getTime() <= t &&
      s.endDate.getTime() >= t,
  );
}

/** "2026-06-01" → "1/6". */
export function shortDay(d: Date): string {
  return `${d.getUTCDate()}/${d.getUTCMonth() + 1}`;
}
