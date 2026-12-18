/**
 * Glosario del panel: qué significa cada sigla o estado. Es el texto de los tooltips
 * (`Hint`) en grillas de notas e insignias; una frase corta, sin jerga técnica.
 */

/** Columnas de las grillas de notas (Reglamento de Evaluación 2025: 10 + 45 + 40 + 5 = 100). */
export const GRADE_TERMS = {
  SER: 'Ser: valores y actitudes (hasta 10 puntos)',
  SABER: 'Saber: conocimientos (hasta 45 puntos)',
  HACER: 'Hacer: práctica y producción (hasta 40 puntos)',
  AUTO: 'Autoevaluación del estudiante (hasta 5 puntos)',
  TOTAL: 'Suma de las cuatro dimensiones (sobre 100)',
  REC: 'Recuperación: solo si el total es menor a 51; la final queda en esa nota, hasta 51',
  FINAL: 'Nota final del trimestre (mínimo de aprobación: 51)',
  PRE_SIE: 'Revisión de las notas antes de cargarlas al SIE del Ministerio',
} as const

export type GradeTerm = keyof typeof GRADE_TERMS

const GRADE_ALIASES: Record<string, GradeTerm> = {
  SER: 'SER',
  SAB: 'SABER',
  SABER: 'SABER',
  HAC: 'HACER',
  HACER: 'HACER',
  AUT: 'AUTO',
  AUTO: 'AUTO',
  AUTOEVALUACION: 'AUTO',
  AUTOEVALUACIÓN: 'AUTO',
  TOT: 'TOTAL',
  SUMA: 'TOTAL',
  REC: 'REC',
  'RECUP.': 'REC',
  FIN: 'FINAL',
  FINAL: 'FINAL',
  'PRE-SIE': 'PRE_SIE',
}

/** Explicación de una sigla de la grilla de notas (acepta SAB, SABER, «HACER (/40)»…). */
export function gradeTermHint(label: string): string | undefined {
  const key = label.trim().toUpperCase().replace(/\s*\(.*\)$/, '')
  const term = GRADE_ALIASES[key]
  return term ? GRADE_TERMS[term] : undefined
}

/** Estados escolares del estudiante (insignias de Población escolar e Inscripciones). */
export const STUDENT_STATUS_HINTS: Record<string, string> = {
  INSCRITO: 'Inscripción confirmada con código RUDE',
  REVISION_SIE: 'Falta confirmar la inscripción en el SIE (código RUDE pendiente)',
  RETIRADO: 'Dado de baja: ya no asiste a la unidad educativa',
}
