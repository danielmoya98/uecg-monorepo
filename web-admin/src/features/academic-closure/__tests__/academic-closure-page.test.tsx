import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('@/features/academic-years/api/academic-years.service', () => ({
  AcademicYearsService: {
    getAll: vi.fn(async () => ({
      data: [
        { id: 'y25', year: 2025, name: 'Gestión 2025', status: 'CLOSED' },
        { id: 'y26', year: 2026, name: 'Gestión 2026', status: 'ACTIVE' },
      ],
    })),
  },
}))
vi.mock('@/features/classrooms/api/classrooms.service', () => ({
  ClassroomsService: {
    getAll: vi.fn(async () => ({ data: [{ id: 'cl-1', level: 'PRIMARIA', grade: 'PRIMERO', section: 'A', shift: 'MANANA' }] })),
  },
}))
const getAnnualSheet = vi.fn()
const calculateAnnualAverages = vi.fn()
vi.mock('../api/academic-closure.service', () => ({
  AcademicClosureService: {
    getAnnualSheet: (...a: unknown[]) => getAnnualSheet(...a),
    calculateAnnualAverages: (...a: unknown[]) => calculateAnnualAverages(...a),
    recordDecemberExam: vi.fn(),
    generatePromotionDictamen: vi.fn(),
    migrateEnrollments: vi.fn(),
  },
}))
const { toast } = vi.hoisted(() => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }))
vi.mock('sonner', () => ({ toast }))

import AcademicClosurePage from '../components/academic-closure-page'

const sheet = {
  classroom: { id: 'cl-1', level: 'PRIMARIA', grade: 'PRIMERO', section: 'A', academicYear: 2026 },
  trimesters: [],
  subjects: [{ id: 's1', name: 'Matemática', code: null, teacher: 'Ana' }],
  students: [
    { enrollmentId: 'e1', studentId: 'st1', rudeCode: null, fullName: 'Perez Juan', promotionStatus: 'PENDING', promotionNotes: null, gradesBySubject: [] },
  ],
}

function setup() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={qc}>
      <AcademicClosurePage />
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  getAnnualSheet.mockReset().mockResolvedValue(sheet)
  calculateAnnualAverages.mockReset().mockResolvedValue({})
  Object.values(toast).forEach((f) => f.mockReset())
})

describe('AcademicClosurePage', () => {
  it('elige la gestión ACTIVA y carga la sábana del primer curso', async () => {
    setup()
    await waitFor(() => expect(getAnnualSheet).toHaveBeenCalledWith('cl-1'))
    expect(await screen.findByText('Perez Juan')).toBeInTheDocument()
  })

  it('consolidar promedios usa la gestión y el curso elegidos y recarga la sábana', async () => {
    setup()
    await screen.findByText('Perez Juan')
    fireEvent.click(screen.getByRole('button', { name: /consolidar promedios anuales/i }))
    await waitFor(() => expect(calculateAnnualAverages).toHaveBeenCalledWith({ academicYearId: 'y26', classroomId: 'cl-1' }))
    await waitFor(() => expect(getAnnualSheet).toHaveBeenCalledTimes(2))
    expect(toast.success).toHaveBeenCalled()
  })

  it('si el cálculo falla muestra el error del servidor', async () => {
    calculateAnnualAverages.mockRejectedValue({ response: { data: { message: 'Trimestres abiertos' } } })
    setup()
    await screen.findByText('Perez Juan')
    fireEvent.click(screen.getByRole('button', { name: /consolidar promedios anuales/i }))
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Trimestres abiertos'))
  })
})
