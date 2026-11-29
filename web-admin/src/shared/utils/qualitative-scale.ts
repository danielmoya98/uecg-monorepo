/**
 * Valoración cualitativa oficial (Reglamento de Evaluación, art. 50).
 * Debe coincidir con api/src/common/helpers/qualitative-scale.ts.
 */
export type QualitativeCode = "ED" | "DA" | "DO" | "DP";

export interface QualitativeLevel {
  code: QualitativeCode;
  label: string;
  min: number;
  max: number;
  promoted: boolean;
}

export const QUALITATIVE_SCALE: readonly QualitativeLevel[] = [
  { code: "ED", label: "En Desarrollo", min: 0, max: 50, promoted: false },
  { code: "DA", label: "Desarrollo Aceptable", min: 51, max: 68, promoted: true },
  { code: "DO", label: "Desarrollo Óptimo", min: 69, max: 84, promoted: true },
  { code: "DP", label: "Desarrollo Pleno", min: 85, max: 100, promoted: true },
];

export function qualitativeOf(score: number | null | undefined): QualitativeLevel | null {
  if (score === null || score === undefined || Number.isNaN(score)) return null;
  const n = Math.round(score);
  return QUALITATIVE_SCALE.find((l) => n <= l.max) ?? QUALITATIVE_SCALE[QUALITATIVE_SCALE.length - 1];
}

export const QUALITATIVE_LEGEND = QUALITATIVE_SCALE.map(
  (l) => `${l.code} ${l.label} (${l.min}-${l.max})`,
).join(" · ");
