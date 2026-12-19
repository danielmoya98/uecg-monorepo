import { describe, expect, it, vi, beforeEach } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { EnrollmentsService } from '../../api/enrollments.service'
import { useStudentCheck } from '../use-student-check'

let client: QueryClient
const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>
const ana = { studentName: 'Mamani Ana', lastYear: 2025, enrolledIn: null }
const liveCheck = vi.spyOn(EnrollmentsService, 'liveCheck')

describe('useStudentCheck', () => {
  beforeEach(() => {
    liveCheck.mockReset()
    client = new QueryClient()
  })

  it('una CI inscrita en la gestión bloquea; una de otra gestión solo avisa', async () => {
    liveCheck.mockResolvedValue({
      ci: { ...ana, enrolledIn: { grade: 'PRIMERO', section: 'A', level: 'PRIMARIA' } },
      rudeCode: null,
    })
    const first = renderHook(() => useStudentCheck({ ci: '1234567', academicYearId: 'y1' }), { wrapper })
    expect(first.result.current.ciStatus?.tone).toBe('checking')
    await waitFor(() => expect(first.result.current.ciBlocked).toBe(true))
    expect(first.result.current.ciStatus?.message).toContain('Mamani Ana')

    liveCheck.mockResolvedValue({ ci: ana, rudeCode: null })
    const second = renderHook(() => useStudentCheck({ ci: '1234567', academicYearId: 'y2' }), { wrapper })
    await waitFor(() => expect(second.result.current.ciStatus?.tone).toBe('warning'))
    expect(second.result.current.ciBlocked).toBe(false)
  })

  it('no consulta con datos incompletos', async () => {
    const { result } = renderHook(() => useStudentCheck({ ci: '12', rudeCode: '80' }), { wrapper })
    await new Promise((r) => setTimeout(r, 600))
    expect(liveCheck).not.toHaveBeenCalled()
    expect(result.current).toMatchObject({ ciStatus: null, rudeStatus: null })
  })

  it('si la consulta falla, no molesta ni bloquea', async () => {
    liveCheck.mockRejectedValue(new Error('sin red'))
    const { result } = renderHook(() => useStudentCheck({ rudeCode: '80730145' }), { wrapper })
    await waitFor(() => expect(liveCheck).toHaveBeenCalled())
    await waitFor(() => expect(result.current.rudeStatus).toBeNull())
    expect(result.current.rudeBlocked).toBe(false)
  })
})
