/** Reglas de las alertas tempranas. Un 0 apaga la regla. */
export interface AlertRules {
  /** Materias con la última nota por debajo de 51. */
  failingSubjects: number;
  /** Puntos que baja el promedio entre los dos últimos trimestres. */
  gradeDrop: number;
  /** Días completos de falta sin justificar en los últimos 30 días. */
  absences: number;
  /** Faltas graves o muy graves de la gestión, sin contar las anuladas. */
  seriousFaults: number;
}

export const DEFAULT_RULES: AlertRules = {
  failingSubjects: 2,
  gradeDrop: 10,
  absences: 3,
  seriousFaults: 1,
};
export const ABSENCE_WINDOW_DAYS = 30;
const PASSING_SCORE = 51;
/** Con menos materias en común, el promedio no es comparable. */
const MIN_COMMON_SUBJECTS = 2;

export type ReasonType =
  | "FAILING"
  | "GRADE_DROP"
  | "ABSENCES"
  | "SERIOUS_FAULT";
export type AlertLevel = "URGENT" | "WATCH";

export interface AlertReason {
  type: ReasonType;
  count: number;
  /** Frase lista para mostrar. */
  text: string;
  /** Detalle: materias, fechas o títulos. */
  details: string[];
}

export interface GradeRow {
  subject: string;
  trimester: number;
  scoreSer: number | null;
  scoreSaber: number | null;
  scoreHacer: number | null;
  scoreAuto: number | null;
  totalScore: number | null;
  finalScore: number | null;
  status: string;
}
export interface FaultRow {
  title: string;
  faultType: string;
}
export interface StudentFacts {
  grades: GradeRow[];
  /** Días de falta completa, 'YYYY-MM-DD', en orden. */
  absentDays: string[];
  faults: FaultRow[];
}

const times = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;

/** Una planilla a medio llenar suma poco y parecería reprobada: solo vale completa o publicada. */
const scoreOf = (g: GradeRow): number | null => {
  const complete = [g.scoreSer, g.scoreSaber, g.scoreHacer, g.scoreAuto].every(
    (s) => s !== null,
  );
  return g.status !== "DRAFT" || complete
    ? (g.finalScore ?? g.totalScore)
    : null;
};

/** Notas válidas de cada materia, por trimestre. */
export function scoresBySubject(
  rows: GradeRow[],
): Map<string, Map<number, number>> {
  const bySubject = new Map<string, Map<number, number>>();
  for (const row of rows) {
    const score = scoreOf(row);
    if (score === null) continue;
    const scores = bySubject.get(row.subject) ?? new Map<number, number>();
    scores.set(row.trimester, score);
    bySubject.set(row.subject, scores);
  }
  return bySubject;
}

/** Materias cuya última nota no alcanza a 51, de la más baja a la más alta. */
export const failingSubjects = (bySubject: Map<string, Map<number, number>>) =>
  [...bySubject]
    .map(([subject, scores]) => ({
      subject,
      score: scores.get(Math.max(...scores.keys()))!,
    }))
    .filter((s) => s.score < PASSING_SCORE)
    .sort((a, b) => a.score - b.score || a.subject.localeCompare(b.subject));

function gradeReasons(rows: GradeRow[], rules: AlertRules): AlertReason[] {
  const bySubject = scoresBySubject(rows);
  const reasons: AlertReason[] = [];
  const failing = failingSubjects(bySubject);
  if (rules.failingSubjects && failing.length >= rules.failingSubjects) {
    reasons.push({
      type: "FAILING",
      count: failing.length,
      text: `${times(failing.length, "materia", "materias")} con nota menor a ${PASSING_SCORE}`,
      details: failing.map((s) => `${s.subject}: ${s.score}`),
    });
  }

  const trimesters = [
    ...new Set([...bySubject.values()].flatMap((s) => [...s.keys()])),
  ].sort((a, b) => b - a);
  if (rules.gradeDrop && trimesters.length > 1) {
    const [last, previous] = trimesters;
    const common = [...bySubject.values()].filter(
      (s) => s.has(last) && s.has(previous),
    );
    const average = (t: number) =>
      common.reduce((sum, s) => sum + s.get(t)!, 0) / common.length;
    if (common.length >= MIN_COMMON_SUBJECTS) {
      const [before, now] = [
        Math.round(average(previous)),
        Math.round(average(last)),
      ];
      if (before - now >= rules.gradeDrop) {
        reasons.push({
          type: "GRADE_DROP",
          count: before - now,
          text: `El promedio bajó ${times(before - now, "punto", "puntos")}`,
          details: [
            `Trimestre ${previous}: ${before}`,
            `Trimestre ${last}: ${now}`,
          ],
        });
      }
    }
  }
  return reasons;
}

/** Motivos por los que un estudiante necesita atención, según las reglas. */
export function evaluateStudent(
  facts: StudentFacts,
  rules: AlertRules,
): AlertReason[] {
  const reasons = gradeReasons(facts.grades, rules);

  const absent = facts.absentDays.length;
  if (rules.absences && absent >= rules.absences) {
    reasons.push({
      type: "ABSENCES",
      count: absent,
      text: `${times(absent, "día", "días")} de falta sin justificar en ${ABSENCE_WINDOW_DAYS} días`,
      details: facts.absentDays.map((d) => d.split("-").reverse().join("/")),
    });
  }

  if (rules.seriousFaults && facts.faults.length >= rules.seriousFaults) {
    reasons.push({
      type: "SERIOUS_FAULT",
      count: facts.faults.length,
      text: times(
        facts.faults.length,
        "falta grave de conducta",
        "faltas graves de conducta",
      ),
      details: facts.faults.map((f) =>
        f.faultType === "MUY_GRAVE" ? `${f.title} (muy grave)` : f.title,
      ),
    });
  }
  return reasons;
}

/**
 * Lo que un docente ve de un estudiante en su materia: la última nota bajo 51, una caída que de
 * repetirse lo dejaría bajo 51 (bajar de 95 a 84 no es un riesgo) y las clases a las que faltó.
 */
export function evaluateSubject(
  scores: Map<number, number>,
  absentDays: string[],
  rules: Pick<AlertRules, "gradeDrop" | "absences">,
): AlertReason[] {
  const reasons: AlertReason[] = [];
  const [last, previous] = [...scores.keys()].sort((a, b) => b - a);
  const now = scores.get(last);
  if (now !== undefined && now < PASSING_SCORE) {
    reasons.push({
      type: "FAILING",
      count: PASSING_SCORE - now,
      text: `Nota ${now} en el trimestre ${last}`,
      details: [],
    });
  }
  const before = scores.get(previous);
  if (rules.gradeDrop && now !== undefined && before !== undefined) {
    const drop = before - now;
    if (drop >= rules.gradeDrop && now - drop < PASSING_SCORE) {
      reasons.push({
        type: "GRADE_DROP",
        count: drop,
        text: `Bajó ${times(drop, "punto", "puntos")}: de ${before} a ${now}`,
        details: [],
      });
    }
  }
  if (rules.absences && absentDays.length >= rules.absences) {
    reasons.push({
      type: "ABSENCES",
      count: absentDays.length,
      text: `Faltó ${times(absentDays.length, "día", "días")} a tu clase en ${ABSENCE_WINDOW_DAYS} días`,
      details: absentDays.map((d) => d.split("-").reverse().join("/")),
    });
  }
  return reasons;
}

/** Urgente: dos o más motivos a la vez, o una falta muy grave. */
export const levelOf = (
  reasons: AlertReason[],
  faults: FaultRow[],
): AlertLevel =>
  reasons.length > 1 ||
  (reasons.some((r) => r.type === "SERIOUS_FAULT") &&
    faults.some((f) => f.faultType === "MUY_GRAVE"))
    ? "URGENT"
    : "WATCH";

export type Covered = Partial<Record<ReasonType, number>>;

/**
 * Atendida: cada motivo ya se había visto con el mismo valor o uno peor. `followUps` va del más
 * reciente al más antiguo; de cada motivo vale la última vez que alguien lo vio.
 */
export const isAttended = (
  reasons: AlertReason[],
  followUps: Covered[],
): boolean =>
  reasons.every((r) => {
    const seen = followUps.find((c) => c[r.type] !== undefined)?.[r.type];
    return seen !== undefined && r.count <= seen;
  });
