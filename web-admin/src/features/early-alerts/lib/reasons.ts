import type { AlertRules, ReasonType } from '../types/early-alerts.types'

export const REASON_LABELS: Record<ReasonType, string> = {
  FAILING: 'Notas bajas',
  GRADE_DROP: 'Promedio en baja',
  ABSENCES: 'Faltas',
  SERIOUS_FAULT: 'Conducta',
}

interface RuleField {
  key: keyof AlertRules
  source: 'grades' | 'attendance' | 'conduct'
  label: string
  hint: string
  unit: string
  max: number
  /** Valor al encender una regla que estaba apagada. */
  initial: number
}

/** Los máximos son los que acepta la API (`AlertRulesDto`). */
export const RULE_FIELDS: RuleField[] = [
  {
    key: 'failingSubjects',
    source: 'grades',
    label: 'Notas bajas',
    hint: 'Materias cuya última nota es menor a 51.',
    unit: 'materias o más',
    max: 15,
    initial: 2,
  },
  {
    key: 'gradeDrop',
    source: 'grades',
    label: 'Promedio en baja',
    hint: 'Cuánto bajó el promedio respecto al trimestre anterior.',
    unit: 'puntos o más',
    max: 50,
    initial: 10,
  },
  {
    key: 'absences',
    source: 'attendance',
    label: 'Faltas sin justificar',
    hint: 'Días completos en los últimos 30 días.',
    unit: 'días o más',
    max: 20,
    initial: 3,
  },
  {
    key: 'seriousFaults',
    source: 'conduct',
    label: 'Conducta',
    hint: 'Faltas graves o muy graves de esta gestión, sin las anuladas.',
    unit: 'faltas o más',
    max: 10,
    initial: 1,
  },
]
