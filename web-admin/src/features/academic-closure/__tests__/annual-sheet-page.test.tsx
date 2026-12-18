import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('@/features/academic-years/api/academic-years.service', () => ({
  AcademicYearsService: {
    getAll: vi.fn(async () => ({
      data: [
        { id: 'y25', year: 2025, name: 'Gestión 2025', status: 'CLOSED', startDate: '2025-02-03' },
        { id: 'y26', year: 2026, name: 'Gestión 2026', status: 'ACTIVE', startDate: '2026-02-02' },
      ],
    })),
  },
}))
const classroomsGetAll = vi.fn()
vi.mock('@/features/classrooms/api/classrooms.service', () => ({
  ClassroomsService: { getAll: (...a: unknown[]) => classroomsGetAll(...a) },
}))
const getAnnualSheet = vi.fn()
const calculateAnnualAverages = vi.fn()
vi.mock('../api/academic-closure.service', () => ({
  AcademicClosureService: {
    getAnnualSheet: (...a: unknown[]) => getAnnualSheet(...a),
    calculateAnnualAverages: (...a: unknown[]) => calculateAnnualAverages(...a),
    generatePromotionDictamen: vi.fn(),
  },
}))

import AnnualSheetPage, { type SheetTarget } from '../components/annual-sheet-page'

const grade = (avg: number | null) => ({
  subjectId: 's1', subjectName: 'Matemática', t1: 40, t2: 45, t3: 50, annualAverage: avg,
  needsDecemberExam: false, decemberScore: null, finalScore: avg, isApproved: avg !== null && avg >= 51,
})
const sheetFor = (id: string, avg: number | null, status = 'PENDING') => ({
  classroom: { id, level: 'PRIMARIA', grade: 'PRIMERO', section: 'A', academicYear: 2026 },
  trimesters: [{ id: 't3', order: 3, name: 'TERCERO', isOpen: false }],
  subjects: [{ id: 's1', name: 'Matemática', code: null, teacher: 'Ana' }],
  students: [
    { enrollmentId: 'e1', studentId: 'st1', rudeCode: null, fullName: 'Perez  Juan', promotionStatus: status, promotionNotes: null, gradesBySubject: [grade(avg)] },
    { enrollmentId: 'e2', studentId: 'st2', rudeCode: null, fullName: 'Rojas Ana Maria', promotionStatus: status, promotionNotes: null, gradesBySubject: [grade(avg)] },
  ],
})

function setup(target: SheetTarget | null = null) {
  const onGoToWizard = vi.fn()
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={qc}>
      <AnnualSheetPage target={target} onGoToWizard={onGoToWizard} />
    </QueryClientProvider>,
  )
  return { onGoToWizard }
}

beforeEach(() => {
  classroomsGetAll.mockReset().mockResolvedValue({
    data: [
      { id: 'cl-1', level: 'PRIMARIA', grade: 'PRIMERO', section: 'A', shift: 'MANANA' },
      { id: 'cl-2', level: 'PRIMARIA', grade: 'SEGUNDO', section: 'A', shift: 'MANANA' },
    ],
  })
  getAnnualSheet.mockReset().mockImplementation(async (id: string) => sheetFor(id, null))
  calculateAnnualAverages.mockReset()
})

describe('AnnualSheetPage', () => {
  it('abre la gestión activa y la sábana del primer curso, en estados legibles', async () => {
    setup()
    await waitFor(() => expect(getAnnualSheet).toHaveBeenCalledWith('cl-1'))
    expect(await screen.findByText('Perez Juan')).toBeInTheDocument()
    fireEvent.click(screen.getAllByRole('combobox')[0])
    expect(screen.getByRole('option', { name: '2026 · Activa' })).toBeInTheDocument()
    expect(screen.getByRole('option', { name: '2025 · Cerrada' })).toBeInTheDocument()
  })

  it('es solo de consulta: no calcula nada y lleva al paso del asistente que falta', async () => {
    const { onGoToWizard } = setup()
    await screen.findByText('Perez Juan')
    expect(screen.queryByRole('button', { name: /consolidar|emitir dictamen/i })).toBeNull()
    expect(screen.getByText('Faltan promedios anuales en este curso.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /calcularlos en el asistente/i }))
    expect(onGoToWizard).toHaveBeenCalledWith('averages')
    expect(calculateAnnualAverages).not.toHaveBeenCalled()
  })

  it('sin dictamen manda al paso del dictamen', async () => {
    getAnnualSheet.mockImplementation(async (id: string) => sheetFor(id, 60))
    const { onGoToWizard } = setup()
    fireEvent.click(await screen.findByRole('button', { name: /emitirlo en el asistente/i }))
    expect(onGoToWizard).toHaveBeenCalledWith('dictamen')
  })

  it('desde el asistente abre el curso pedido y filtra al estudiante (aunque cambien los espacios)', async () => {
    getAnnualSheet.mockImplementation(async (id: string) => sheetFor(id, 45, 'RETENIDO'))
    setup({ academicYearId: 'y26', classroomId: 'cl-2', search: 'Perez Juan' })
    await waitFor(() => expect(getAnnualSheet).toHaveBeenCalledWith('cl-2'))
    expect(await screen.findByText('Perez Juan')).toBeInTheDocument()
    expect(screen.queryByText('Rojas Ana Maria')).toBeNull()
    expect(screen.getByText('Retenido')).toBeInTheDocument()
  })
})
