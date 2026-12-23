import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import '@testing-library/jest-dom'
import { VisitorsService, type Visitor } from '../../api/visitors.service'
import { VisitorsTable } from '../visitors-table'

vi.mock('../../api/visitors.service', () => ({ VisitorsService: { list: vi.fn(), create: vi.fn(), exit: vi.fn() } }))

const visitor = (over: Partial<Visitor> = {}): Visitor => ({
  id: 'v1',
  fullName: 'Rosa Choque',
  ci: '5678901',
  visiting: 'Dirección',
  reason: null,
  enteredAt: '2027-03-10T13:05:00.000Z',
  exitedAt: null,
  registeredBy: 'Pedro Condori',
  exitBy: null,
  status: 'INSIDE',
  ...over,
})
const show = (items: Visitor[], props: { isToday?: boolean; canRecord?: boolean } = {}) => {
  vi.mocked(VisitorsService.list).mockResolvedValue({ date: '2027-03-10', total: items.length, inside: items.filter((v) => v.status === 'INSIDE').length, items })
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <VisitorsTable date="2027-03-10" isToday canRecord {...props} />
    </QueryClientProvider>,
  )
}

describe('Visitantes en portería', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(VisitorsService.create).mockResolvedValue()
    vi.mocked(VisitorsService.exit).mockResolvedValue()
  })

  it('muestra quién sigue adentro y marca su salida', async () => {
    show([visitor(), visitor({ id: 'v2', fullName: 'Juan Mamani', ci: null, status: 'LEFT', exitedAt: '2027-03-10T14:00:00.000Z' })])
    expect(await screen.findByText('2 visitantes · 1 adentro ahora')).toBeInTheDocument()
    expect(screen.getByText('Sin C.I.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Marcar la salida de/ }))
    await waitFor(() => expect(VisitorsService.exit).toHaveBeenCalledWith('v1'))
  })

  it('registra un ingreso sin enviar los campos vacíos', async () => {
    show([])
    fireEvent.click(await screen.findByRole('button', { name: 'Registrar visitante' }))
    fireEvent.change(await screen.findByLabelText('Nombre completo'), { target: { value: ' Rosa Choque ' } })
    fireEvent.change(screen.getByLabelText('A quién visita'), { target: { value: 'Regencia' } })
    fireEvent.click(screen.getByRole('button', { name: 'Registrar ingreso' }))
    await waitFor(() => expect(VisitorsService.create).toHaveBeenCalledWith({ fullName: 'Rosa Choque', visiting: 'Regencia', ci: undefined, reason: undefined }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('quien solo consulta, o mira otro día, no puede registrar', async () => {
    show([visitor({ status: 'NO_EXIT' })], { isToday: false })
    expect(await screen.findByText('Sin salida marcada')).toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })
})
