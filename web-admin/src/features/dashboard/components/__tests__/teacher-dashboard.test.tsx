import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { TeacherDay, TeacherStats, TeacherYearSummary } from '../../types/dashboard.types'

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

const room = { id: 'c1', level: 'SECUNDARIA', grade: 'TERCERO', section: 'A' }
const lesson = (id: string, over: object) => ({
  id, startTime: '08:00', endTime: '09:20', subjectName: id, classroom: room, room: 'Aula 3',
  isSubstitution: false, teacherName: 'Titular', coveredBy: null, status: 'DONE', attendance: 'TAKEN', ...over,
})
const emptyDay: TeacherDay = {
  date: '2027-05-12', noClassesToday: null, classes: [], next: null, missedAttendance: [], windowDays: 14,
  trimester: null, pendingGrades: [], atRisk: { total: 0, urgent: 0 },
}
const getTeacherDay = vi.fn(async (): Promise<TeacherDay> => emptyDay)
vi.mock('../../api/dashboard.service', () => ({
  DashboardService: { getTeacherYearSummary: () => getTeacherYearSummary(), getTeacherDay: () => getTeacherDay() },
}))
vi.mock('@tanstack/react-router', () => ({
  Link: ({ to, search, children }: { to: string; search?: Record<string, string>; children: React.ReactNode }) => (
    <a href={`${to}?${new URLSearchParams(search)}`}>{children}</a>
  ),
}))

import { useAppStore } from '@/shared/store/use-app-store'
import TeacherDashboard from '../teacher-dashboard'

const base: TeacherStats = {
  studentsCount: 0,
  currentTrimester: 'Cerrado',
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
    expect(screen.queryByText(/clases de hoy/i)).not.toBeInTheDocument()
  })

  it('con una gestión cerrada elegida en el encabezado muestra su resultado', async () => {
    useAppStore.setState({ selectedYear: '2026', selectedYearId: 'y26' })
    setup({ ...base, mode: 'IN_SESSION' })
    expect(await screen.findByText('Resultado de la gestión 2026')).toBeInTheDocument()
    expect(screen.queryByText(/vacaciones ·/i)).not.toBeInTheDocument()
    expect(getTeacherYearSummary).toHaveBeenCalled()
  })

  it('sin clases ni pendientes: dice el motivo, la próxima clase y que está al día', async () => {
    getTeacherDay.mockResolvedValue({
      ...emptyDay,
      noClassesToday: 'Feriado local',
      next: { ...lesson('Química', {}), date: '2027-05-13' } as unknown as TeacherDay['next'],
    })
    setup({ ...base, mode: 'IN_SESSION' })
    expect(await screen.findByText('Hoy no hay clases: Feriado local.')).toBeInTheDocument()
    expect(screen.getByText(/^Mañana · Química/)).toBeInTheDocument()
    expect(screen.getByText('Estás al día')).toBeInTheDocument()
  })

  it('con clases: enlaza la lista que falta, muestra suplencias y lleva a cada pendiente', async () => {
    getTeacherDay.mockResolvedValue({
      ...emptyDay,
      classes: [
        lesson('Física', {}),
        lesson('Química', { status: 'NOW', attendance: 'PENDING', isSubstitution: true }),
        lesson('Biología', { attendance: 'COVERED', coveredBy: 'Suplente Uno' }),
      ] as unknown as TeacherDay['classes'],
      missedAttendance: [{ date: '2027-05-10', startTime: '11:00', endTime: '12:20', subject: 'Arte', classroom: room }],
      trimester: { name: 'TRIMESTRE_1', endDate: '2027-05-20', ended: false },
      pendingGrades: [
        { assignmentId: 'a1', subject: 'Física', classroom: room, missing: 5, drafts: 2, total: 30, overdue: false, extendedUntil: null },
      ],
      atRisk: { total: 4, urgent: 1 },
    })
    setup({ ...base, mode: 'IN_SESSION' })
    expect(await screen.findByRole('link', { name: 'Pasar lista' })).toHaveAttribute('href', '/attendance?class=Qu%C3%ADmica')
    expect(screen.getByText('Lista tomada')).toBeInTheDocument()
    expect(screen.getByText('1 sin lista')).toBeInTheDocument()
    // La que dicta el suplente no cuenta como propia.
    expect(screen.getByText('2 clases hoy')).toBeInTheDocument()
    expect(screen.getByText('Suplencia: cubres a Titular')).toBeInTheDocument()
    expect(screen.getByText('Hoy la dicta Suplente Uno')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Faltan 5 de 30/ })).toHaveAttribute('href', '/grades?classroom=c1&assignment=a1')
    expect(screen.getByText(/1 urgente/)).toBeInTheDocument()
    expect(screen.getByText('Arte')).toBeInTheDocument()
  })
})
