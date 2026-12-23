import { PASSING_SCORE } from "../annual-closure/annual-closure.service";
import { QUALITATIVE_SCALE } from "../common/helpers/qualitative-scale";

export interface ScoreStats {
  /** Estudiantes con nota. */
  count: number;
  average: number;
  min: number;
  max: number;
  /** La mitad central del curso está entre estas dos notas: cuanto más lejos, más disparejo. */
  middle: [number, number];
  failing: number;
  /** Estudiantes por valoración, en el orden ED, DA, DO, DP. */
  bands: number[];
}

const round1 = (n: number) => Math.round(n * 10) / 10;

/** Percentil con interpolación lineal sobre una lista ya ordenada. */
function percentile(sorted: number[], p: number) {
  const at = (sorted.length - 1) * p;
  const low = Math.floor(at);
  const next = sorted[low + 1] ?? sorted[low];
  return Math.round(sorted[low] + (next - sorted[low]) * (at - low));
}

export function scoreStats(scores: number[]): ScoreStats | null {
  if (!scores.length) return null;
  const sorted = [...scores].sort((a, b) => a - b);
  return {
    count: sorted.length,
    average: round1(sorted.reduce((sum, s) => sum + s, 0) / sorted.length),
    min: sorted[0],
    max: sorted[sorted.length - 1],
    middle: [percentile(sorted, 0.25), percentile(sorted, 0.75)],
    failing: sorted.filter((s) => s < PASSING_SCORE).length,
    bands: QUALITATIVE_SCALE.map(
      (b) => sorted.filter((s) => s >= b.min && s <= b.max).length,
    ),
  };
}
