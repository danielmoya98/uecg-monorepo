import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '@/shared/api/client'
import { ConfirmDialogHost } from '@/shared/ui'
import { withLiveAccess } from '@/features/auth/lib/panel-access'
import { DelegationsService } from '../api/delegations.service'
import { DelegateTaskDialog } from '../components/delegate-task-dialog'
import { DelegationsPanel } from '../components/delegations-panel'
import { addDays, lastDayLabel, todayYmd } from '../lib/delegation-rules'

const TASKS = [
  { id: 'NOTICES', label: 'Publicar avisos', description: 'Avisos', guardians: false },
  { id: 'WEBSITE', label: 'Editar el sitio web', description: 'Sitio', guardians: true },
]
const wrap = (ui: React.ReactNode) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      {ui}
      <ConfirmDialogHost />
    </QueryClientProvider>,
  )

beforeEach(() => {
  vi.restoreAllMocks()
  vi.spyOn(DelegationsService, 'tasks').mockResolvedValue({ maxDays: 30, tasks: TASKS })
})

describe('Delegar tarea', () => {
  const open = (role = 'DOCENTE') =>
    wrap(<DelegateTaskDialog open to={{ id: 'ana', name: 'Ana Prueba', role }} onClose={vi.fn()} />)
  const submit = () => fireEvent.submit(document.getElementById('delegate-task-form')!)

  it('envía persona, tarea, fechas y motivo; antes exige completarlos', async () => {
    const create = vi.spyOn(DelegationsService, 'create').mockResolvedValue({ taskLabel: 'x', user: { fullName: 'Ana' } } as never)
    open()
    fireEvent.click(await screen.findByRole('radio', { name: /Publicar avisos/ }))
    submit()
    expect(await screen.findByRole('alert')).toHaveTextContent('motivo')
    expect(create).not.toHaveBeenCalled()

    fireEvent.change(screen.getByLabelText('Motivo'), { target: { value: '  Semana de inscripciones ' } })
    submit()
    const today = todayYmd()
    await waitFor(() =>
      expect(create.mock.calls[0]?.[0]).toEqual({
        userId: 'ana', task: 'NOTICES', startDate: today, endDate: addDays(today, 6), reason: 'Semana de inscripciones',
      }),
    )
  })

  it('a un padre solo le ofrece tareas sin datos de otros estudiantes', async () => {
    open('PADRE')
    expect(await screen.findByRole('radio', { name: /sitio web/ })).toBeInTheDocument()
    expect(screen.queryByRole('radio', { name: /Publicar avisos/ })).toBeNull()
  })
})

describe('Tareas delegadas', () => {
  it('quitar pide confirmación y muestra el último día, no el de la medianoche', async () => {
    vi.spyOn(DelegationsService, 'list').mockResolvedValue({
      meta: { total: 1, totalPages: 1 },
      data: [{
        id: 'g1', task: 'NOTICES', taskLabel: 'Publicar avisos', reason: 'Apoyo', status: 'ACTIVE',
        startsAt: '2026-03-10T04:00:00Z', expiresAt: '2026-03-21T04:00:00Z', revokedAt: null, revokedBy: null,
        user: { id: 'ana', fullName: 'Ana Prueba', role: 'DOCENTE' }, grantedBy: { id: 'dir', fullName: 'Dirección' },
      }],
    })
    const revoke = vi.spyOn(DelegationsService, 'revoke').mockResolvedValue()
    wrap(<DelegationsPanel onDelegate={vi.fn()} />)
    expect(lastDayLabel('2026-03-21T04:00:00Z')).toMatch(/^20 /)
    fireEvent.click(await screen.findByRole('button', { name: 'Quitar «Publicar avisos» a Ana Prueba' }))
    expect(revoke).not.toHaveBeenCalled()
    fireEvent.click(await screen.findByRole('button', { name: 'Quitar tarea' }))
    await waitFor(() => expect(revoke).toHaveBeenCalledWith('g1'))
  })
})

describe('entrada al panel', () => {
  const user = (role: string) => ({ id: 'u', fullName: 'U', email: 'u@x.test', role, permissions: ['a'] }) as never
  const me = (delegations: unknown[]) =>
    vi.spyOn(api, 'get').mockResolvedValue({ data: { user: { permissions: ['a', 'b'], delegations } } })

  it('un padre entra solo si tiene una tarea delegada vigente', async () => {
    me([])
    expect(await withLiveAccess(user('PADRE'))).toBeNull()
    me([{ id: 'g' }])
    expect((await withLiveAccess(user('PADRE')))?.permissions).toEqual(['a', 'b'])
  })

  it('si /auth/me falla, el personal entra igual y el padre no', async () => {
    vi.spyOn(api, 'get').mockRejectedValue(new Error('red'))
    expect((await withLiveAccess(user('DOCENTE')))?.permissions).toEqual(['a'])
    expect(await withLiveAccess(user('PADRE'))).toBeNull()
  })
})
