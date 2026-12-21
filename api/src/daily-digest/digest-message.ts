export interface DigestFacts {
  students: {
    students: number;
    withRecords: number;
    absentDay: number;
    late: number;
    escapes: number;
    justified: number;
  };
  /** Docentes con clases terminadas hoy sin asistencia. */
  teachersMissing: number;
  classesMissing: number;
  classesExpected: number;
  citationsToday: number;
  citationsNext: number;
  /** «mañana» o «el lunes». */
  nextDay: string;
}

const count = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;

/** Texto del aviso: solo cantidades, porque se ve con el celular bloqueado. */
export function digestMessage(f: DigestFacts): string {
  const s = f.students;
  const lines: string[] = [];
  if (s.withRecords === 0) {
    lines.push("Asistencia: hoy no se registró a ningún estudiante.");
  } else {
    const attended = s.withRecords - s.absentDay - s.justified;
    const unrecorded = s.students - s.withRecords;
    const details = [
      s.absentDay && count(s.absentDay, "falta", "faltas"),
      s.late && count(s.late, "atraso", "atrasos"),
      s.escapes && count(s.escapes, "fuga", "fugas"),
      s.justified && count(s.justified, "licencia", "licencias"),
      unrecorded > 0 && `${unrecorded} sin registro`,
    ].filter(Boolean);
    lines.push(
      `Asistencia: ${attended} de ${s.students}${details.length ? ` (${details.join(", ")})` : ""}.`,
    );
  }
  if (f.teachersMissing > 0)
    lines.push(
      `${count(f.teachersMissing, "docente no pasó", "docentes no pasaron")} lista en ${count(f.classesMissing, "clase", "clases")}.`,
    );
  else if (f.classesExpected > 0)
    lines.push("Todos los docentes pasaron lista.");
  const citations = [
    f.citationsToday && `${f.citationsToday} hoy`,
    f.citationsNext && `${f.citationsNext} ${f.nextDay}`,
  ].filter(Boolean);
  if (citations.length) lines.push(`Citaciones: ${citations.join(" y ")}.`);
  return lines.join(" ");
}
