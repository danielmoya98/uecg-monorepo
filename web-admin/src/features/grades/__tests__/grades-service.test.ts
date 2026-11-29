import { describe, it, expect, vi, beforeEach } from 'vitest'

const get = vi.fn()
const post = vi.fn()
vi.mock('@/shared/api/client', () => ({ api: { get: (...a: unknown[]) => get(...a), post: (...a: unknown[]) => post(...a) } }))

import { GradesService } from '../api/grades.service'

beforeEach(() => {
  get.mockReset()
  post.mockReset()
})

describe('GradesService · Pre-SIE', () => {
  it('adapta la matriz de la API (nombres nuevos y antiguos) y calcula el resumen', async () => {
    get.mockResolvedValue({
      data: {
        classroom: { id: 'cl-1', courseTitle: 'Tercero A' },
        trimester: { id: 'tr-1', name: 'Primer trimestre' },
        subjects: [{ subjectId: 's1', subjectName: 'Matemática', teacherName: 'Ana', assignmentId: 'a1' }],
        matrix: [
          {
            enrollmentId: 'e1',
            studentId: 'st1',
            rude: 'R1',
            fullName: 'Perez Juan',
            status: 'ADVERTENCIA',
            subjectsGrades: { s1: { totalScore: 80, status: 'CONFORME' } },
          },
        ],
        issues: [{ severity: 'ADVERTENCIA', studentName: 'Perez Juan', subjectName: 'Matemática', message: 'x' }],
      },
    })
    const m = await GradesService.getPreSieMatrix('cl-1', 'tr-1')
    expect(m.classroomName).toBe('Tercero A')
    expect(m.subjects[0]).toMatchObject({ id: 's1', name: 'Matemática' })
    expect(m.students[0]).toMatchObject({ rudeCode: 'R1', overallStatus: 'ADVERTENCIA' })
    // Celdas incompletas se completan con null y notas vacías
    expect(m.students[0].subjects.s1).toMatchObject({ totalScore: 80, scoreSer: null, notes: [] })
    expect(m.consistencySummary).toMatchObject({ overallStatus: 'ADVERTENCIA', warningCount: 1, criticalCount: 0, compliantGrades: 1, totalGradesExpected: 1 })
  })

  it('con errores críticos el estado general es CRITICO', async () => {
    get.mockResolvedValue({ data: { subjects: [], matrix: [], issues: [{ severity: 'CRITICO' }] } })
    const m = await GradesService.getPreSieMatrix('cl-1', 'tr-1')
    expect(m.consistencySummary.overallStatus).toBe('CRITICO')
  })
})
