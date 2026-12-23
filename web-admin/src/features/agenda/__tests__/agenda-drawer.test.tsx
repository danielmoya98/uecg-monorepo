import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { api } from '@/shared/api/client'
import { AgendaDrawer } from '../components/agenda-drawer'

vi.mock('@tanstack/react-router', async (original) => ({
  ...(await original<typeof import('@tanstack/react-router')>()),
  useBlocker: () => ({ status: 'idle' }),
}))
vi.mock('@/shared/api/client', () => ({ api: { get: vi.fn(), post: vi.fn(), delete: vi.fn() } }))
const http = vi.mocked(api)

const agenda = {
  canWrite: true,
  isNotebookMode: false,
  items: [{ id: '1', kind: 'EXAM', title: 'Fracciones', notes: 'Traer regla', date: '2027-03-15' }],
}
const show = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <AgendaDrawer isOpen onClose={vi.fn()} assignmentId="a" label="3ro B · Física" />
    </QueryClientProvider>,
  )

describe('Exámenes y tareas', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    http.get.mockResolvedValue({ data: agenda })
    http.post.mockResolvedValue({ data: {} })
  })

  it('anota un examen con su fecha', async () => {
    show()
    expect(await screen.findByText('Fracciones')).toBeInTheDocument()
    expect(screen.getByText(/lunes,? 15 de marzo/i)).toBeInTheDocument()
    const save = screen.getByRole('button', { name: 'Anotar y avisar al curso' })
    expect(save).toBeDisabled()
    fireEvent.change(screen.getByLabelText('Tema'), { target: { value: ' Óptica ' } })
    fireEvent.change(screen.getByLabelText('Fecha'), { target: { value: '2030-03-20' } })
    fireEvent.click(save)
    await waitFor(() =>
      expect(http.post).toHaveBeenCalledWith('/agenda/assignments/a', { kind: 'EXAM', title: 'Óptica', date: '2030-03-20' }),
    )
    await waitFor(() => expect(screen.getByLabelText('Tema')).toHaveValue(''))
  })

  it('el titular con suplente solo lee', async () => {
    http.get.mockResolvedValue({ data: { ...agenda, canWrite: false } })
    show()
    expect(await screen.findByText(/Solo lectura/)).toBeInTheDocument()
    expect(screen.queryByLabelText('Tema')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Quitar Fracciones' })).toBeNull()
  })
})
