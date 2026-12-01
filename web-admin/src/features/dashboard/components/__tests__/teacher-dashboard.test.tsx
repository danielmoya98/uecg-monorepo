import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { TeacherStats, TeacherYearSummary } from '../../types/dashboard.types'

const years = [
  { id: 'y26', year: 2026, name: 'Gestión 2026', status: 'CLOSED', startDate: '2026-02-02', endDate: '2026-12-11' },
  { id: 'y27', year: 2027, name: 'Gestión 2027', status: 'ACTIVE', startDate: '2027-02-01', endDate: '2027-12-10' },
]
vi.mock('@/features/academic-years/api/academic-years.service', () => ({
  AcademicYearsService: {
    getAll: vi.fn(async () => ({ data: years })),
    getById: vi.fn(async (id: string) => ({ ...years.find((y) => y.id === id), trimesters: [] })),
  },
}))

const summary: TeacherYearSummary = {
  year: { id: 'y26', year: 2026, status: 'CLOSED' },
  studentsCount: 20,
  outcomes: { promoted: 18, retained: 2, graduated: 0, pending: 0 },
  attendance: { total: 100, present: 88, late: 2, absent: 10, excused: 0, rate: 90 },
  courses: [
    { assignmentId: 'ta1', subject: 'Matemáticas', group: 'SEGUNDO "A"', level: 'SECUNDARIA', students: 20, average: 67, approved: 17, failed: 3 },
  ],
}
const getTeacherYearSummary = vi.fn(async () => summary)
vi.mock('../../api/dashboard.service', () => ({
  DashboardService: { getTeacherYearSummary: () => getTeacherYearSummary() },
}))
vi.mock('@tanstack/react-router', () => ({ Link: ({ children }: { children: React.ReactNode }) => <a>{children}</a> }))

import { useAppStore } from '@/shared/store/use-app-store'
import TeacherDashboard from '../teacher-dashboard'

const base: TeacherStats = {
  nextClassTime: '--:--',
  nextSubject: 'SIN CLASES',
  nextGroup: 'LIBRE',
  studentsCount: 0,
  attendanceStatus: 'Al día',
  currentTrimester: 'Cerrado',
  todaySchedule: [],
}

function setup(stats: TeacherStats) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={qc}>
      <TeacherDashboard stats={stats} isLoading={false} />
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  useAppStore.setState({ selectedYear: null, selectedYearId: null })
  getTeacherYearSummary.mockClear()
})

describe('Panel docente por gestión', () => {
  it('en vacaciones muestra el resultado anterior, el inicio de clases y la carga nueva, sin agenda', async () => {
    setup({
      ...base,
      mode: 'VACATION',
      upcomingYear: { year: 2027, startDate: '2027-02-01T00:00:00.000Z' },
      nextYearLoad: [{ subject: 'Física', group: 'TERCERO "A"', level: 'SECUNDARIA' }],
      yearSummary: summary,
    })
    expect(await screen.findByText(/la gestión 2027 empieza el 1 de febrero/i)).toBeInTheDocument()
    expect(screen.getByText('Resultado de la gestión 2026')).toBeInTheDocument()
    expect(screen.getByText('Matemáticas')).toBeInTheDocument()
    expect(screen.getByText('90%')).toBeInTheDocument()
    expect(screen.getByText('Tu carga 2027')).toBeInTheDocument()
    expect(screen.queryByText(/agenda de hoy/i)).not.toBeInTheDocument()
  })

  it('con una gestión cerrada elegida en el encabezado muestra su resultado', async () => {
    useAppStore.setState({ selectedYear: '2026', selectedYearId: 'y26' })
    setup({ ...base, mode: 'IN_SESSION' })
    expect(await screen.findByText('Resultado de la gestión 2026')).toBeInTheDocument()
    expect(screen.queryByText(/vacaciones ·/i)).not.toBeInTheDocument()
    expect(getTeacherYearSummary).toHaveBeenCalled()
  })

  it('con clases muestra el panel del día', async () => {
    setup({ ...base, mode: 'IN_SESSION' })
    expect(await screen.findByText(/agenda de hoy/i)).toBeInTheDocument()
  })
})
