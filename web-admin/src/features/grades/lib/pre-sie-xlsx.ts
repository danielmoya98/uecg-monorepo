import { buildXlsx } from '@/shared/utils/xlsx-writer'
import type { PreSieMatrixResponse } from '../types/grades.types'

const SCORES = [
  ['SER', 'scoreSer'],
  ['SABER', 'scoreSaber'],
  ['HACER', 'scoreHacer'],
  ['AUTO', 'scoreAuto'],
  ['TOTAL', 'totalScore'],
  ['REC', 'recoveryScore'],
  ['FINAL', 'finalScore'],
] as const

type Row = Array<string | number | null>

/** Filas de la planilla: el RUDE va como texto (Excel le cambiaría los últimos dígitos) y las notas como número. */
export function preSieRows({ subjects, students }: PreSieMatrixResponse): Row[] {
  return [
    [
      'NRO', 'RUDE', 'ESTUDIANTE', 'ESTADO_MATRICULA',
      ...subjects.flatMap((s) => SCORES.map(([label]) => `${s.name}_${label}`)),
      'ESTADO_CONSISTENCIA',
    ],
    ...students.map((st, i): Row => [
      i + 1, st.rudeCode || '', st.fullName, st.studentStatus,
      ...subjects.flatMap((s) => SCORES.map(([, key]) => st.subjects[s.assignmentId]?.[key] ?? null)),
      st.overallStatus,
    ]),
  ]
}

export function preSieWorkbook(matrix: PreSieMatrixResponse): { blob: Blob; fileName: string } {
  const rows = preSieRows(matrix)
  const widths = rows[0].map((h, c) => (c === 0 ? 6 : c === 1 ? 22 : c === 2 ? 38 : Math.max(10, String(h).length + 2)))
  // Windows no admite \ / : * ? " < > | en el nombre de un archivo.
  const fileName = `Pre_SIE_${matrix.classroomName}_${matrix.trimesterName}.xlsx`.replace(/[\\/:*?"<>|]/g, '').replace(/\s+/g, '_')
  return { blob: buildXlsx(rows, { sheetName: 'Pre-SIE', widths }), fileName }
}
