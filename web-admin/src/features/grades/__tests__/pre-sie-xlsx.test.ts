import { describe, expect, it } from 'vitest'
import { preSieRows, preSieWorkbook } from '../lib/pre-sie-xlsx'
import type { PreSieMatrixResponse } from '../types/grades.types'

const matrix = {
  classroomName: '3.º "A" Primaria',
  trimesterName: '1.er trimestre',
  subjects: [
    { id: 's1', name: 'Matemática', teacherName: 'X', assignmentId: 'a1' },
    { id: 's2', name: 'Música', teacherName: 'Y', assignmentId: 'a2' },
  ],
  students: [
    {
      enrollmentId: 'e1', rudeCode: '80730123201812345', fullName: 'Ejemplo Ana', studentStatus: 'INSCRITO', overallStatus: 'CONFORME',
      subjects: { a1: { scoreSer: 0, scoreSaber: 40, scoreHacer: 38, scoreAuto: 5, totalScore: 83, recoveryScore: null, finalScore: 83 } },
    },
  ],
} as unknown as PreSieMatrixResponse

describe('Pre-SIE en Excel', () => {
  it('lleva el RUDE como texto, las notas como número y deja vacío lo que falta', () => {
    const [head, row] = preSieRows(matrix)
    expect(head).toHaveLength(4 + 14 + 1)
    expect(row).toHaveLength(head.length)
    expect(row[1]).toBe('80730123201812345')
    expect(row.slice(4, 11)).toEqual([0, 40, 38, 5, 83, null, 83])
    expect(row.slice(11, 18).every((v) => v === null)).toBe(true)
  })

  it('usa un nombre de archivo válido en Windows', async () => {
    const { blob, fileName } = preSieWorkbook(matrix)
    expect(fileName).toBe('Pre_SIE_3.º_A_Primaria_1.er_trimestre.xlsx')
    expect(new TextDecoder().decode(await blob.arrayBuffer())).toContain('t="inlineStr"><is><t xml:space="preserve">80730123201812345')
  })
})
