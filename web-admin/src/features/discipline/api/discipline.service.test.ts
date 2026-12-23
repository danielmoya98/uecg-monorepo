import { beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '@/shared/api/client'
import { DisciplineService } from './discipline.service'

vi.mock('@/shared/api/client', () => ({ api: { post: vi.fn() } }))

const payload = { studentId: 's1', guardianId: undefined, reason: 'BEHAVIOR' as const, title: 'T', description: 'D', scheduledDate: '2099-01-01' }

describe('Emitir una citación', () => {
  beforeEach(() => vi.mocked(api.post).mockReset().mockResolvedValue({ data: {} }))

  it('sin documento envía los datos como siempre', async () => {
    await DisciplineService.createCitation(payload)
    expect(vi.mocked(api.post).mock.calls[0][1]).toBe(payload)
  })

  it('con documento envía un formulario y omite lo vacío', async () => {
    await DisciplineService.createCitation(payload, new File(['%PDF'], 'acta.pdf', { type: 'application/pdf' }))
    const form = vi.mocked(api.post).mock.calls[0][1] as FormData
    expect((form.get('file') as File).name).toBe('acta.pdf')
    expect(form.get('studentId')).toBe('s1')
    expect(form.has('guardianId')).toBe(false)
  })
})
