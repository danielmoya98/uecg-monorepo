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
const online = { id: 'h', title: 'Ejercicios', submitBy: '2027-03-15T22:00:00.000Z', acceptsLate: true, students: 2, submitted: 1, toReview: 1 }
const roster = {
  ...online,
  notes: null,
  canReview: true,
  students: [
    {
      enrollmentId: 'e1',
      name: 'Mamani Ana',
      submission: { id: 's1', text: 'Mi respuesta', hasDocument: true, submittedAt: '2027-03-15T23:00:00.000Z', late: true, feedback: null, reviewed: false },
    },
    { enrollmentId: 'e2', name: 'Quispe Luis', submission: null },
  ],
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
    http.get.mockImplementation((url) =>
      Promise.resolve({ data: url.endsWith('/submissions') ? roster : url.startsWith('/homework') ? [online] : agenda }),
    )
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

  it('crea una tarea que se entrega por la app', async () => {
    show()
    fireEvent.change(await screen.findByLabelText('Tema'), { target: { value: 'Ensayo' } })
    fireEvent.change(screen.getByLabelText('Fecha'), { target: { value: '2030-03-20' } })
    expect(screen.queryByRole('switch', { name: 'Se entrega por la app' })).toBeNull()
    fireEvent.click(screen.getByRole('combobox', { name: 'Qué es' }))
    fireEvent.click(await screen.findByRole('option', { name: 'Tarea' }))
    fireEvent.click(screen.getByRole('switch', { name: 'Se entrega por la app' }))
    fireEvent.change(screen.getByLabelText('Hora límite de ese día'), { target: { value: '18:30' } })
    fireEvent.click(screen.getByRole('button', { name: 'Anotar y avisar al curso' }))
    await waitFor(() =>
      expect(http.post).toHaveBeenCalledWith('/agenda/assignments/a', {
        kind: 'TASK', title: 'Ensayo', date: '2030-03-20', submitTime: '18:30', acceptsLate: false,
      }),
    )
  })

  it('muestra quién entregó y quién falta, y deja comentar', async () => {
    show()
    expect(await screen.findByText(/1 por revisar/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Ver entregas de Ejercicios' }))
    expect(await screen.findByText('Mi respuesta')).toBeInTheDocument()
    expect(screen.getByText('Con retraso')).toBeInTheDocument()
    expect(screen.getByText('Faltan (1)')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Ver archivo/ })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Comentar a Mamani Ana' }))
    fireEvent.change(screen.getByLabelText('Comentario para Mamani Ana'), { target: { value: ' Bien ' } })
    fireEvent.click(screen.getByRole('button', { name: 'Enviar comentario' }))
    await waitFor(() => expect(http.post).toHaveBeenCalledWith('/homework/submissions/s1/feedback', { feedback: 'Bien' }))
  })

  it('el titular con suplente solo lee', async () => {
    http.get.mockImplementation((url) => Promise.resolve({ data: url.startsWith('/homework') ? [] : { ...agenda, canWrite: false } }))
    show()
    expect(await screen.findByText(/Solo lectura/)).toBeInTheDocument()
    expect(screen.queryByLabelText('Tema')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Quitar Fracciones' })).toBeNull()
  })
})
