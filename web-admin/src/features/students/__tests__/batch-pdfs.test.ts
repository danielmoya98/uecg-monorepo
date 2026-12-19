import { beforeEach, describe, expect, it, vi } from 'vitest'
import { IdentityService } from '@/features/identity/api/identity.service'
import { exportCarnetBatch } from '../lib/batch-pdfs'
import type { StudentRow } from '../types/student-row'

vi.mock('@react-pdf/renderer', async (original) => ({
  ...(await original<object>()),
  pdf: () => ({ toBlob: async () => new Blob(['pdf']) }),
}))

const row = (id: string, extra: Partial<StudentRow> = {}) =>
  ({ id: `e-${id}`, studentId: id, studentName: id, names: id, lastNamePaterno: '', lastNameMaterno: '', status: 'INSCRITO', classroomInfo: { grade: 'PRIMERO', section: 'A', level: 'PRIMARIA' }, ...extra }) as StudentRow

describe('exportCarnetBatch', () => {
  beforeEach(() => vi.restoreAllMocks())

  it('reimprime el carnet vigente y solo emite a quien no tiene', async () => {
    vi.spyOn(IdentityService, 'getStudentQR').mockImplementation(async (id) => (id === 'con' ? { isActive: true, qr: 'data:a' } : { isActive: false, qr: null }))
    const generate = vi.spyOn(IdentityService, 'generateQR').mockResolvedValue({ isActive: true, qr: 'data:b' })
    const { fileName } = await exportCarnetBatch([row('con'), row('sin'), row('suelto', { classroomInfo: undefined })], 2026)
    expect(generate.mock.calls).toEqual([['sin']])
    expect(fileName).toMatch(/^Carnets_2_estudiantes_/)
  })
})
