import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { api } from '@/shared/api/client'
import { CopyItemsDrawer } from '../components/copy-items-drawer'

vi.mock('@tanstack/react-router', async (original) => ({
  ...(await original<typeof import('@tanstack/react-router')>()),
  useBlocker: () => ({ status: 'idle' }),
}))
vi.mock('@/shared/api/client', () => ({ api: { get: vi.fn(), post: vi.fn() } }))
const http = vi.mocked(api)

const item = (id: string, title: string) => ({
  id, title, teacherAssignmentId: 'a', trimesterId: 'tr', dimension: 'HACER', kind: 'ACTIVITY', maxScore: 50,
  activityDate: '2027-03-01T00:00:00.000Z', dueDate: '2027-03-04T00:00:00.000Z', createdAt: '', scores: [],
})
const target = (id: string, section: string, over = {}) => ({
  id, blocked: null, items: [], classroom: { level: 'SECUNDARIA', grade: 'TERCERO', section, shift: 'MANANA' }, ...over,
})
let targets: unknown[]
const onClose = vi.fn()
const show = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <CopyItemsDrawer isOpen onClose={onClose} teacherAssignmentId="a" trimesterId="tr" />
    </QueryClientProvider>,
  )

describe('Copiar actividades a otro curso', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    targets = [
      target('b', 'B', { items: [{ title: 'práctica 1', dimension: 'HACER', activityDate: '2027-03-01T00:00:00.000Z' }] }),
      target('c', 'C', { blocked: 'El trimestre está cerrado.' }),
    ]
    http.get.mockImplementation((url: string) =>
      Promise.resolve({ data: url.includes('copy-targets') ? targets : { items: [item('1', 'Práctica 1'), item('2', 'Tarea 2')], students: [] } }),
    )
    http.post.mockResolvedValue({ data: { copied: 1, skipped: 0 } })
  })

  it('omite la repetida y copia con la fecha cambiada', async () => {
    show()
    expect(await screen.findByRole('checkbox', { name: /"?C"?.*cerrado/ })).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: 'Elegir todas' }))
    fireEvent.click(screen.getByRole('checkbox', { name: /Tercero.*B/ }))
    expect(screen.getByText('Ya existe')).toBeInTheDocument()

    const date = screen.getByLabelText(/^Fecha de Tarea 2/)
    fireEvent.change(date, { target: { value: '2027-03-05' } })
    expect(screen.getByText('La entrega no puede ser anterior a la fecha.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Crear 1 copia' })).toBeDisabled()
    fireEvent.change(screen.getByLabelText(/^Entrega de Tarea 2/), { target: { value: '2027-03-08' } })
    fireEvent.click(screen.getByRole('button', { name: 'Crear 1 copia' }))

    await waitFor(() =>
      expect(http.post).toHaveBeenCalledWith('/grades/continuous/items/copy', {
        teacherAssignmentId: 'a',
        trimesterId: 'tr',
        targets: [{ teacherAssignmentId: 'b', items: [{ itemId: '2', activityDate: '2027-03-05', dueDate: '2027-03-08' }] }],
      }),
    )
    await waitFor(() => expect(onClose).toHaveBeenCalled())
  })

  it('lo dice si no hay otro curso', async () => {
    targets = []
    show()
    expect(await screen.findByText('No hay otro curso')).toBeInTheDocument()
  })
})
