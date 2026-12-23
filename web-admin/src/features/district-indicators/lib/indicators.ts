import { GRADE_DISPLAY_MAP } from '@/features/classrooms/types/classrooms.types'
import { buildXlsx } from '@/shared/utils/xlsx-writer'
import type { DistrictIndicators, GradeIndicators, IndicatorCounts } from '../api/district-indicators.service'

export interface IndicatorRow {
  key: string
  label: string
  kind: 'grade' | 'level' | 'total'
  courses: number
  male: IndicatorCounts
  female: IndicatorCounts
  both: IndicatorCounts
}

const KEYS = ['enrolled', 'transferred', 'withdrawn', 'dropped', 'current', 'approved', 'failed', 'pending'] as const
const sum = (list: IndicatorCounts[]) =>
  Object.fromEntries(KEYS.map((k) => [k, list.reduce((n, c) => n + c[k], 0)])) as unknown as IndicatorCounts

const row = (key: string, label: string, kind: IndicatorRow['kind'], grades: GradeIndicators[]): IndicatorRow => {
  const male = sum(grades.map((g) => g.male))
  const female = sum(grades.map((g) => g.female))
  return { key, label, kind, courses: grades.reduce((n, g) => n + g.courses, 0), male, female, both: sum([male, female]) }
}

export const levelLabel = (level: string) => level.charAt(0) + level.slice(1).toLowerCase()

/** Una fila por grado, el total de cada nivel debajo de sus grados y, al final, el del colegio. */
export function indicatorRows(grades: GradeIndicators[]): IndicatorRow[] {
  const levels = [...new Set(grades.map((g) => g.level))]
  return [
    ...levels.flatMap((level) => {
      const own = grades.filter((g) => g.level === level)
      return [
        ...own.map((g) => row(`${level}-${g.grade}`, `${GRADE_DISPLAY_MAP[g.grade] ?? g.grade} de ${levelLabel(level)}`, 'grade', [g])),
        row(level, `Total ${levelLabel(level)}`, 'level', own),
      ]
    }),
    row('total', 'Total del colegio', 'total', grades),
  ]
}

const rate = (part: number, whole: number) => (whole ? Math.round((part / whole) * 1000) / 10 : null)
/** Abandono sobre todos los que se inscribieron en el año. */
export const dropoutRate = (c: IndicatorCounts) => rate(c.dropped, c.enrolled)
/** Aprobados sobre quienes ya tienen dictamen. */
export const approvalRate = (c: IndicatorCounts) => rate(c.approved, c.approved + c.failed)
export const percent = (n: number | null) => (n === null ? '—' : `${String(n).replace('.', ',')} %`)

/** Lo que va con varones, mujeres y total, en el Excel y en el PDF. */
export const COLUMNS: { key: keyof IndicatorCounts; label: string }[] = [
  { key: 'enrolled', label: 'Inscritos en el año' },
  { key: 'transferred', label: 'Traslados' },
  { key: 'withdrawn', label: 'Retiros' },
  { key: 'dropped', label: 'Abandono' },
  { key: 'current', label: 'Matrícula actual' },
  { key: 'approved', label: 'Aprobados' },
  { key: 'failed', label: 'Reprobados' },
]
/** Sin ningún dictamen, «0 aprobados» sería un dato falso: queda vacío. */
export const countOf = (c: IndicatorCounts, key: keyof IndicatorCounts) =>
  (key === 'approved' || key === 'failed') && c.approved + c.failed === 0 ? null : c[key]
const SEXES = [['male', 'Varones'], ['female', 'Mujeres'], ['both', 'Total']] as const

export function indicatorSheet(grades: GradeIndicators[]): (string | number | null)[][] {
  return [
    ['Grado', 'Cursos', ...COLUMNS.flatMap((c) => SEXES.map(([, sex]) => `${c.label} - ${sex}`)), 'Sin dictamen', '% abandono', '% aprobación'],
    ...indicatorRows(grades).map((r) => [
      r.label,
      r.courses,
      ...COLUMNS.flatMap((c) => SEXES.map(([sex]) => countOf(r[sex], c.key))),
      r.both.pending,
      dropoutRate(r.both),
      approvalRate(r.both),
    ]),
  ]
}

export function indicatorsWorkbook(data: DistrictIndicators) {
  const rows = indicatorSheet(data.grades)
  return {
    blob: buildXlsx(rows, { sheetName: `Gestión ${data.year}`, widths: rows[0].map((h, i) => (i === 0 ? 26 : Math.max(9, String(h).length + 2))) }),
    fileName: `Indicadores_Distrital_${data.year}.xlsx`,
  }
}

export async function indicatorsPdf(data: DistrictIndicators) {
  const [{ pdf }, { IndicatorsDocument }] = await Promise.all([import('@react-pdf/renderer'), import('../components/indicators-document')])
  return { blob: await pdf(IndicatorsDocument({ data })).toBlob(), fileName: `Indicadores_Distrital_${data.year}.pdf` }
}
