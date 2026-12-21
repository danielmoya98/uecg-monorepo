import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { EarlyAlertsService } from '../api/early-alerts.service'
import { TeacherRiskPage } from '../components/teacher-risk-page'
import type { SubjectRisk } from '../types/early-alerts.types'

const navigate = vi.fn()
let search: Record<string, string> = {}
vi.mock('@tanstack/react-router', async (original) => ({
  ...(await original<typeof import('@tanstack/react-router')>()),
  useRouteContext: () => ({ can: () => false }),
  useSearch: () => search,
  useNavigate: () => navigate,
  Link: ({ children }: { children: React.ReactNode }) => <a href="/">{children}</a>,
}))
vi.mock('@/shared/hooks/use-nav-breadcrumbs', () => ({ useNavBreadcrumbs: () => [] }))
vi.mock('../api/early-alerts.service', () => ({ EarlyAlertsService: { mine: vi.fn() } }))
const service = vi.mocked(EarlyAlertsService)

const risk = (over: Partial<SubjectRisk>): SubjectRisk => ({
  enrollmentId: 'e1',
  assignmentId: 'a1',
  fullName: 'Ejemplo Ana',
  subject: 'Física',
  classroom: { id: 'c1', level: 'SECUNDARIA', grade: 'TERCERO', section: 'A', shift: 'MANANA' },
  level: 'WATCH',
  reasons: [{ type: 'FAILING', count: 6, text: 'Nota 45 en el trimestre 2', details: [] }],
  scores: [40, 45, null],
  ...over,
})
const rules = { failingSubjects: 2, gradeDrop: 10, absences: 3, seriousFaults: 1 }
const show = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <TeacherRiskPage />
    </QueryClientProvider>,
  )

describe('Estudiantes en riesgo del docente', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    search = {}
    service.mine.mockResolvedValue({
      rules,
      students: [
        risk({}),
        risk({
          enrollmentId: 'e2',
          fullName: 'Muestra Luis',
          scores: [null, null, null],
          reasons: [{ type: 'ABSENCES', count: 3, text: 'Faltó 3 días a tu clase en 30 días', details: [] }],
        }),
      ],
    })
  })

  it('dice por qué, cuánto necesita y abre su planilla', async () => {
    show()
    expect(await screen.findByText('Nota 45 en el trimestre 2')).toBeInTheDocument()
    expect(screen.getByText('3.º trim.: necesita 67')).toBeInTheDocument()
    expect(screen.getByText('Sin notas')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Abrir planilla: Ejemplo Ana, Física' }))
    expect(navigate).toHaveBeenCalledWith({ to: '/grades', search: { classroom: 'c1', assignment: 'a1' } })
  })

  it('filtra por motivo', async () => {
    search = { reason: 'ABSENCES' }
    show()
    expect(await screen.findByText('Muestra Luis')).toBeInTheDocument()
    expect(screen.queryByText('Ejemplo Ana')).not.toBeInTheDocument()
  })

  it('sin casos lo dice', async () => {
    service.mine.mockResolvedValue({ rules, students: [] })
    show()
    expect(await screen.findByText('Nadie en riesgo por ahora')).toBeInTheDocument()
  })
})
