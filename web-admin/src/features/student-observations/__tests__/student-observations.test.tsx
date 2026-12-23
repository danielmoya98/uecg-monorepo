import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { api } from '@/shared/api/client'
import { ConfirmDialogHost } from '@/shared/ui'
import { StudentObservationsPanel } from '../components/student-observations'
import type { Observation, StudentObservations } from '../types/student-observations.types'

vi.mock('@tanstack/react-router', async (original) => ({
  ...(await original<typeof import('@tanstack/react-router')>()),
  useBlocker: () => ({ status: 'idle' }),
}))
vi.mock('@/shared/api/client', () => ({ api: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() } }))
const http = vi.mocked(api)

const note = (over: Partial<Observation>): Observation => ({
  id: 'o1', kind: 'ACADEMIC', text: 'No entregó dos tareas', createdAt: '2026-10-05T14:00:00Z', editedAt: null,
  author: 'Docente Uno', subject: 'Física', year: 2026, canEdit: true, ...over,
})
let data: StudentObservations
const show = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <StudentObservationsPanel enrollmentId="e1" />
      <ConfirmDialogHost />
    </QueryClientProvider>,
  )

describe('Observaciones de seguimiento', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    data = {
      scope: 'OWN', canWrite: true, isAdvisor: false, subjects: [{ id: 'm1', name: 'Física' }],
      items: [note({}), note({ id: 'o2', text: 'Nota antigua', canEdit: false })],
    }
    http.get.mockImplementation(() => Promise.resolve({ data }))
    http.post.mockResolvedValue({ data: {} })
    http.patch.mockResolvedValue({ data: {} })
    http.delete.mockResolvedValue({ data: {} })
  })

  it('escribe una nueva con su única materia', async () => {
    show()
    fireEvent.click(await screen.findByRole('button', { name: 'Nueva observación' }))
    const save = screen.getByRole('button', { name: 'Guardar observación' })
    expect(save).toBeDisabled()
    fireEvent.change(screen.getByLabelText('Qué observaste'), { target: { value: '  Participó en clase ' } })
    fireEvent.click(save)
    await waitFor(() =>
      expect(http.post).toHaveBeenCalledWith('/student-observations/e1', { kind: 'ACADEMIC', text: 'Participó en clase', subjectId: 'm1' }),
    )
    await waitFor(() => expect(screen.queryByLabelText('Qué observaste')).not.toBeInTheDocument())
  })

  it('solo deja corregir o borrar la reciente, y confirma antes de borrar', async () => {
    show()
    fireEvent.click(await screen.findByRole('button', { name: 'Corregir observación' }))
    fireEvent.change(screen.getByLabelText('Qué observaste'), { target: { value: 'No entregó tres tareas' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar corrección' }))
    await waitFor(() =>
      expect(http.patch).toHaveBeenCalledWith('/student-observations/o1', { kind: 'ACADEMIC', text: 'No entregó tres tareas' }),
    )
    fireEvent.click(await screen.findByRole('button', { name: 'Borrar observación' }))
    expect(http.delete).not.toHaveBeenCalled()
    fireEvent.click(await screen.findByTestId('confirm-accept'))
    await waitFor(() => expect(http.delete).toHaveBeenCalledWith('/student-observations/o1'))
  })

  it('Dirección las lee todas y no escribe', async () => {
    data = { scope: 'ALL', canWrite: false, isAdvisor: false, subjects: [], items: [note({ canEdit: false, subject: null })] }
    show()
    expect(await screen.findByText(/Docente Uno · Asesor del curso/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Nueva|Corregir observación/ })).not.toBeInTheDocument()
  })
})
