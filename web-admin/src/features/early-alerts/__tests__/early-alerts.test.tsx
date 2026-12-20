import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { EarlyAlertsService } from '../api/early-alerts.service'
import { EarlyAlertsPage } from '../components/early-alerts-page'
import type { StudentAlert } from '../types/early-alerts.types'

let permissions: string[] = []
vi.mock('@tanstack/react-router', async (original) => ({
  ...(await original<typeof import('@tanstack/react-router')>()),
  useRouteContext: () => ({ can: (action: string, subject: string) => permissions.includes(`${action}:${subject}`) }),
  useSearch: () => ({}),
  useNavigate: () => vi.fn(),
  Link: ({ children }: { children: React.ReactNode }) => <a href="/">{children}</a>,
}))
vi.mock('@/shared/hooks/use-nav-breadcrumbs', () => ({ useNavBreadcrumbs: () => [] }))
vi.mock('../api/early-alerts.service', () => ({
  EarlyAlertsService: { list: vi.fn(), updateRules: vi.fn(), addFollowUp: vi.fn() },
}))
const service = vi.mocked(EarlyAlertsService)

const alert = (over: Partial<StudentAlert>): StudentAlert => ({
  enrollmentId: 'e1',
  studentId: 's1',
  fullName: 'Ejemplo Ana',
  classroom: { id: 'c1', level: 'SECUNDARIA', grade: 'TERCERO', section: 'A', shift: 'MANANA' },
  level: 'URGENT',
  reasons: [{ type: 'FAILING', count: 2, text: '2 materias con nota menor a 51', details: ['Física: 40', 'Química: 45'] }],
  attended: false,
  followUps: [],
  ...over,
})
const rules = { failingSubjects: 2, gradeDrop: 10, absences: 3, seriousFaults: 1 }

const show = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <EarlyAlertsPage />
    </QueryClientProvider>,
  )

describe('Alertas tempranas', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    permissions = ['read:all:Student', 'manage:all:Institution']
    service.list.mockResolvedValue({
      rules,
      sources: { grades: true, attendance: true, conduct: true },
      alerts: [alert({}), alert({ enrollmentId: 'e2', fullName: 'Muestra Luis', attended: true })],
    })
  })

  it('muestra solo las pendientes y guarda el seguimiento', async () => {
    service.addFollowUp.mockResolvedValue({ id: 'f1' })
    show()
    expect(await screen.findByText('Ejemplo Ana')).toBeInTheDocument()
    expect(screen.queryByText('Muestra Luis')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Ver y atender: Ejemplo Ana' }))
    const drawer = await screen.findByRole('dialog')
    expect(within(drawer).getByText('Física: 40 · Química: 45')).toBeInTheDocument()
    const save = within(drawer).getByRole('button', { name: 'Guardar seguimiento' })
    const note = within(drawer).getByLabelText('Qué se hizo')
    fireEvent.change(note, { target: { value: '  ok  ' } })
    expect(save).toBeDisabled()
    fireEvent.change(note, { target: { value: ' Se llamó a la madre ' } })
    fireEvent.click(save)
    await waitFor(() => expect(service.addFollowUp).toHaveBeenCalledWith('e1', 'Se llamó a la madre'))
  })

  it('apagar una regla la guarda en 0 y un número inválido no se guarda', async () => {
    service.updateRules.mockResolvedValue(rules)
    show()
    await screen.findByText('Ejemplo Ana')
    fireEvent.click(screen.getByRole('button', { name: 'Ajustar reglas' }))
    const drawer = await screen.findByRole('dialog')
    const save = within(drawer).getByRole('button', { name: 'Guardar reglas' })
    expect(save).toBeDisabled()

    fireEvent.click(within(drawer).getByRole('switch', { name: 'Conducta' }))
    const absences = within(drawer).getByLabelText('Avisar desde (días o más)')
    fireEvent.change(absences, { target: { value: '21' } })
    expect(within(drawer).getByText('Un número del 1 al 20')).toBeInTheDocument()
    expect(save).toBeDisabled()
    fireEvent.change(absences, { target: { value: '5' } })
    fireEvent.click(save)
    await waitFor(() => expect(service.updateRules).toHaveBeenCalledWith({ failingSubjects: 2, gradeDrop: 10, absences: 5, seriousFaults: 0 }))
  })

  it('sin permiso de configuración no ofrece ajustar las reglas', async () => {
    permissions = ['read:all:Student']
    show()
    await screen.findByText('Ejemplo Ana')
    expect(screen.queryByRole('button', { name: 'Ajustar reglas' })).not.toBeInTheDocument()
  })
})
