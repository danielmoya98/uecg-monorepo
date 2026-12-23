/**
 * Regla única del "estado del día" de un estudiante.
 *
 * La asistencia se toma por periodo, así que un mismo día tiene varios registros.
 * Para contar días (reportes, contadores, avisos) se usa SIEMPRE esta función:
 *
 *  - EXCUSED : todos los registros son licencia/justificación.
 *  - ABSENT  : ausente en TODOS los periodos registrados (falta del día).
 *  - ESCAPE  : presente/atraso en un periodo y ausente en uno POSTERIOR (fuga).
 *  - PARTIAL : ausente en algunos periodos, sin ser fuga.
 *  - LATE    : sin ausencias y con atraso en su primer periodo registrado.
 *  - PRESENT : el resto.
 *
 * Las licencias (EXCUSED) no cuentan a favor ni en contra: se ignoran al clasificar.
 */
export type DayStatus =
  | 'PRESENT'
  | 'LATE'
  | 'ABSENT'
  | 'PARTIAL'
  | 'ESCAPE'
  | 'EXCUSED';

export interface DayRecord {
  status: string;
  /** Orden del periodo en el día. Sin él no se puede distinguir FUGA de PARCIAL. */
  order?: number;
}

export function classifyDay(records: DayRecord[]): DayStatus | null {
  if (records.length === 0) return null;

  const real = records
    .filter((r) => r.status !== 'EXCUSED')
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  if (real.length === 0) return 'EXCUSED';

  const absents = real.filter((r) => r.status === 'ABSENT');
  const attended = real.filter((r) => r.status !== 'ABSENT');

  if (attended.length === 0) return 'ABSENT';

  if (absents.length > 0) {
    const firstAttendedOrder = attended[0].order;
    const isEscape =
      firstAttendedOrder !== undefined &&
      absents.some((a) => a.order !== undefined && a.order > firstAttendedOrder);
    return isEscape ? 'ESCAPE' : 'PARTIAL';
  }

  return real[0].status === 'LATE' ? 'LATE' : 'PRESENT';
}

/**
 * Días de clase seguidos sin faltar: la racha de hoy y la mejor del periodo.
 *
 * Suma el día asistido (con o sin atraso) y la corta la falta del día sin justificar. La licencia
 * y el día con periodos perdidos (PARTIAL, ESCAPE) ni suman ni cortan.
 */
export function attendanceStreak(days: Iterable<DayStatus>): { current: number; best: number } {
  let current = 0;
  let best = 0;
  for (const d of days) {
    if (d === 'ABSENT') current = 0;
    else if (d === 'PRESENT' || d === 'LATE') best = Math.max(best, ++current);
  }
  return { current, best };
}

/** Cuenta días por estado a partir de registros agrupados por día. */
export function tallyDays(days: Iterable<DayStatus | null>): Record<DayStatus, number> {
  const t: Record<DayStatus, number> = {
    PRESENT: 0,
    LATE: 0,
    ABSENT: 0,
    PARTIAL: 0,
    ESCAPE: 0,
    EXCUSED: 0,
  };
  for (const d of days) if (d) t[d]++;
  return t;
}
