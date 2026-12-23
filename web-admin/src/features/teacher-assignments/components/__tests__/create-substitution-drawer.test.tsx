import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { api } from '@/shared/api/client'
import { CreateSubstitutionDrawer } from '../create-substitution-drawer'

vi.mock('@/shared/api/client', () => ({ api: { get: vi.fn(), post: vi.fn() } }))
const http = vi.mocked(api)

const candidate = (id: string, over = {}) => ({
  id, fullName: `Docente ${id}`, busyLessons: 0, conflicts: [], sameSubject: false, sameClassroom: false, atSchool: true, maxLoad: 3, ...over,
})
const busy = candidate('ocupado', {
  busyLessons: 1,
  conflicts: [{ dayOfWeek: 1, periodName: '1er Periodo', reason: 'OWN', subject: 'Química', classroom: { grade: 'TERCERO', section: 'B', level: 'SECUNDARIA' } }],
})
const suggestions = { lessonDays: 1, lessonCount: 2, candidates: [candidate('libre', { sameSubject: true, maxLoad: 0 }), busy] }

describe('Registrar suplencia', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    http.get.mockImplementation((url: string) => Promise.resolve({ data: url.includes('suggestions') ? suggestions : [] }))
    http.post.mockResolvedValue({ data: {} })
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <CreateSubstitutionDrawer
          isOpen
          onClose={vi.fn()}
          assignment={{ id: 'a', subject: { name: 'Física' }, teacher: { id: 't', fullName: 'Titular' }, classroom: { id: 'c' } } as never}
        />
      </QueryClientProvider>,
    )
  })

  it('con las fechas sugiere a los libres, y a los ocupados con su choque', async () => {
    expect(screen.getByText('Elige las fechas para ver quién está libre.')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText(/Fecha Inicio/), { target: { value: '2027-03-01' } })
    fireEvent.change(screen.getByLabelText(/Fecha Fin/), { target: { value: '2027-03-01' } })

    const free = await screen.findByRole('radio', { name: /Docente libre.*Libre.*Da esta materia.*No tiene clases ese día/ })
    expect(screen.getByText(/2 periodos por cubrir en 1 día. 1 docente está libre/)).toBeInTheDocument()
    expect(screen.queryByText('Docente ocupado')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Ver todos los docentes (2)' }))
    expect(screen.getByRole('radio', { name: /Ocupado en 1 de 2.*Lun 1er Periodo: Química/ })).toBeInTheDocument()

    fireEvent.click(free)
    fireEvent.click(screen.getByRole('button', { name: /Registrar Relevo/ }))
    await waitFor(() =>
      expect(http.post).toHaveBeenCalledWith('/teacher-substitutions', {
        teacherAssignmentId: 'a', substituteTeacherId: 'libre', startDate: '2027-03-01', endDate: '2027-03-01',
      }),
    )
  })
})
