import type { DayStatus } from "../attendance/day-status";

export interface ChildWeek {
  names: string;
  /** Estado de cada día de la semana con asistencia registrada. */
  days: DayStatus[];
  newGrades: number;
  notDelivered: number;
}

const count = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;
const capitalize = (names: string) =>
  names
    .trim()
    .toLowerCase()
    .replace(/(^|\s)\S/g, (c) => c.toUpperCase());

function childLine(name: string, c: ChildWeek): string {
  const of = (...status: DayStatus[]) =>
    c.days.filter((d) => status.includes(d)).length;
  const partial = of("PARTIAL", "ESCAPE");
  const late = of("LATE");
  const excused = of("EXCUSED");
  const parts = [
    c.days.length > 0 && count(of("ABSENT"), "falta", "faltas"),
    partial && `faltó a algunas clases ${count(partial, "día", "días")}`,
    late && count(late, "atraso", "atrasos"),
    excused && count(excused, "licencia", "licencias"),
    c.newGrades && count(c.newGrades, "nota nueva", "notas nuevas"),
    c.notDelivered &&
      count(
        c.notDelivered,
        "actividad sin entregar",
        "actividades sin entregar",
      ),
  ].filter(Boolean);
  return `${name}: ${parts.join(", ")}.`;
}

/**
 * Una línea por hijo, sin las notas ni las materias: se ve con el celular
 * bloqueado. `null` si no hubo clases ni novedades (vacaciones).
 */
export function weeklyMessage(children: ChildWeek[]): string | null {
  const first = (c: ChildWeek) => capitalize(c.names).split(/\s+/)[0];
  const lines = children
    .filter((c) => c.days.length || c.newGrades || c.notDelivered)
    .map((c) => {
      const repeated = children.filter((x) => first(x) === first(c)).length > 1;
      return childLine(repeated ? capitalize(c.names) : first(c), c);
    });
  return lines.length ? lines.join("\n") : null;
}
