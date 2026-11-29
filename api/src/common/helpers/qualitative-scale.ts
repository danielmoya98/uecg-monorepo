/**
 * Valoración cualitativa oficial (Reglamento de Evaluación del Desarrollo
 * Curricular, arts. 50 y 57 — Primaria y Secundaria):
 *   ED  En Desarrollo        hasta 50   → retenido
 *   DA  Desarrollo Aceptable 51 a 68    → promovido
 *   DO  Desarrollo Óptimo    69 a 84    → promovido
 *   DP  Desarrollo Pleno     85 a 100   → promovido
 */
export type QualitativeCode = 'ED' | 'DA' | 'DO' | 'DP';

export interface QualitativeLevel {
  code: QualitativeCode;
  label: string;
  min: number;
  max: number;
  promoted: boolean;
}

export const QUALITATIVE_SCALE: readonly QualitativeLevel[] = [
  { code: 'ED', label: 'En Desarrollo', min: 0, max: 50, promoted: false },
  { code: 'DA', label: 'Desarrollo Aceptable', min: 51, max: 68, promoted: true },
  { code: 'DO', label: 'Desarrollo Óptimo', min: 69, max: 84, promoted: true },
  { code: 'DP', label: 'Desarrollo Pleno', min: 85, max: 100, promoted: true },
];

/** Nivel cualitativo de una nota 0-100 (se redondea como en la libreta). */
export function qualitativeOf(score: number | null | undefined): QualitativeLevel | null {
  if (score === null || score === undefined || Number.isNaN(score)) return null;
  const n = Math.round(score);
  return QUALITATIVE_SCALE.find((l) => n <= l.max) ?? QUALITATIVE_SCALE[QUALITATIVE_SCALE.length - 1];
}

/** Leyenda para pie de documentos: "ED En Desarrollo (0-50) · DA …". */
export const QUALITATIVE_LEGEND = QUALITATIVE_SCALE.map(
  (l) => `${l.code} ${l.label} (${l.min}-${l.max})`,
).join(' · ');
