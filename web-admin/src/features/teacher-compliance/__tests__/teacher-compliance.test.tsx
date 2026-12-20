import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { TeacherComplianceService } from '../api/teacher-compliance.service'
import { TeacherCompliancePage } from '../components/teacher-compliance-page'
import type { TeacherCompliance, TeacherComplianceResponse } from '../types/teacher-compliance.types'

let search: Record<string, string> = {}
vi.mock('@tanstack/react-router', async (original) => ({
  ...(await original<typeof import('@tanstack/react-router')>()),
  useSearch: () => search,
  useNavigate: () => vi.fn(),
}))
vi.mock('@/shared/hooks/use-nav-breadcrumbs', () => ({ useNavBreadcrumbs: () => [] }))
vi.mock('../api/teacher-compliance.service', () => ({ TeacherComplianceService: { list: vi.fn() } }))
const service = vi.mocked(TeacherComplianceService)

const classroom = { id: 'c1', level: 'SECUNDARIA', grade: 'TERCERO', section: 'A' }
const teacher = (over: Partial<TeacherCompliance>): TeacherCompliance => ({
  teacherId: 't1',
  fullName: 'Docente Ejemplo',
  attendance: { expected: 10, missed: [], todayExpected: 2, todayMissed: 0 },
  grades: { expected: 40, published: 40, pending: [] },
  ...over,
})
const pending = { assignmentId: 'a1', subject: 'Física', classroom, missing: 15, drafts: 5, total: 40, overdue: true, extendedUntil: null }
const response = (teachers: TeacherCompliance[], over: Partial<TeacherComplianceResponse> = {}): TeacherComplianceResponse => ({
  date: '2026-06-10',
  windowDays: 14,
  noClassesToday: null,
  trimester: { name: 'PRIMER_TRIMESTRE', endDate: '2026-05-15', ended: true },
  teachers,
  ...over,
})
const show = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <TeacherCompliancePage />
    </QueryClientProvider>,
  )

describe('Cumplimiento docente', () => {
  beforeEach(() => {
    search = {}
    vi.clearAllMocks()
  })

  it('muestra solo a quien debe algo, con el detalle', async () => {
    service.list.mockResolvedValue(
      response([
        teacher({
          attendance: {
            expected: 10,
            missed: [{ date: '2026-06-10', startTime: '08:00', endTime: '09:20', subject: 'Física', classroom }],
            todayExpected: 2,
            todayMissed: 1,
          },
          grades: { expected: 40, published: 25, pending: [pending] },
        }),
        teacher({ teacherId: 't2', fullName: 'Persona Al Día' }),
      ]),
    )
    show()
    const row = (await screen.findByText('Docente Ejemplo')).closest('tr')!
    expect(row.textContent).toContain('Falta en 1 de 2')
    expect(row.textContent).toContain('1 de 10 sin asistencia')
    expect(row.textContent).toContain('15 atrasadas')
    expect(screen.queryByText('Persona Al Día')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Ver detalle/ }))
    const drawer = await screen.findByRole('dialog')
    // La fecha no se corre un día por la zona horaria.
    expect(within(drawer).getByText(/miércoles, 10 de junio/)).toBeInTheDocument()
    expect(within(drawer).getByText('08:00–09:20')).toBeInTheDocument()
    expect(within(drawer).getByText('Faltan 15 de 40 (5 en borrador)')).toBeInTheDocument()
  })

  it('con prórroga o antes de terminar el trimestre sigue al día', async () => {
    search = { tab: 'ok' }
    const grades = { expected: 40, published: 25, pending: [{ ...pending, overdue: false, extendedUntil: '2026-06-12T22:00:00Z' }] }
    service.list.mockResolvedValue(response([teacher({ grades })], { noClassesToday: 'Fin de semana' }))
    show()
    const row = (await screen.findByText('Docente Ejemplo')).closest('tr')!
    expect(row.textContent).toContain('25 de 40 publicadas')
    expect(row.textContent).toContain('Fin de semana')
    expect(row.textContent).not.toContain('atrasadas')
  })

  it('avisa cuando todos están al día', async () => {
    service.list.mockResolvedValue(response([teacher({})]))
    show()
    expect(await screen.findByText('Todos los docentes están al día')).toBeInTheDocument()
  })
})
