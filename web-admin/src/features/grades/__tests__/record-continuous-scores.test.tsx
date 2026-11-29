import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import '@testing-library/jest-dom'
import { RecordContinuousScoresModal } from '../components/record-continuous-scores-modal'
import type { ContinuousAssessmentItem, ContinuousAssessmentScore } from '../types/grades.types'

vi.mock('framer-motion', () => {
  const passthrough = ({ children, ...props }: { children?: React.ReactNode } & Record<string, unknown>) => {
    const dom = { ...props }
    for (const k of ['initial', 'animate', 'exit', 'transition', 'layout', 'layoutId', 'variants']) delete dom[k]
    return <div {...(dom as React.HTMLAttributes<HTMLDivElement>)}>{children}</div>
  }
  const motion = new Proxy({}, { get: () => passthrough })
  return { motion, m: motion, AnimatePresence: ({ children }: { children: React.ReactNode }) => <>{children}</> }
})

const recordItemScores = vi.fn().mockResolvedValue(undefined)
const getItemScores = vi.fn()
vi.mock('../api/grades.service', () => ({
  GradesService: {
    getItemScores: (...a: unknown[]) => getItemScores(...a),
    recordItemScores: (...a: unknown[]) => recordItemScores(...a),
  },
}))

const item: ContinuousAssessmentItem = {
  id: 'i1',
  teacherAssignmentId: 'a1',
  trimesterId: 't1',
  dimension: 'HACER',
  kind: 'ACTIVITY',
  title: 'Maqueta del sistema solar',
  maxScore: 20,
  activityDate: '2027-03-01',
  dueDate: '2027-03-04',
  createdAt: '2027-03-01T10:00:00Z',
}

const row = (enrollmentId: string, name: string, status: ContinuousAssessmentScore['status'], score: number | null = null) => ({
  id: `${item.id}:${enrollmentId}`,
  continuousItemId: item.id,
  enrollmentId,
  score,
  status,
  feedback: null,
  enrollment: { id: enrollmentId, student: { id: enrollmentId, names: '', lastNamePaterno: name, lastNameMaterno: '' } },
})

const renderModal = () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <RecordContinuousScoresModal isOpen onClose={() => {}} item={item} teacherAssignmentId="a1" trimesterId="t1" isEditable />
    </QueryClientProvider>,
  )
}

describe('Registro de entregas del cuaderno pedagógico', () => {
  beforeEach(() => {
    recordItemScores.mockClear()
    getItemScores.mockResolvedValue([
      row('e1', 'ANA', 'PENDING'),
      row('e2', 'BETO', 'PENDING'),
      row('e3', 'CARLA', 'DELIVERED', 18),
    ])
  })

  it('envía solo los cambios con su estado y avisa que se notificará al tutor', async () => {
    renderModal()
    const ana = await screen.findByRole('radiogroup', { name: /Estado de ANA/i })
    fireEvent.change(screen.getByLabelText(/Nota de ANA/i), { target: { value: '15' } })
    expect(within(ana).getByRole('radio', { name: 'Entregó' })).toHaveAttribute('aria-checked', 'true')

    const beto = screen.getByRole('radiogroup', { name: /Estado de BETO/i })
    fireEvent.click(within(beto).getByRole('radio', { name: 'No entregó' }))
    expect(screen.getByText(/se avisará a los tutores de 1 estudiante/i)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Guardar registro \(2\)/i }))

    await waitFor(() => expect(recordItemScores).toHaveBeenCalled())
    expect(recordItemScores).toHaveBeenCalledWith('i1', {
      scores: [
        { enrollmentId: 'e1', status: 'DELIVERED', score: 15, feedback: undefined },
        { enrollmentId: 'e2', status: 'NOT_DELIVERED', score: null, feedback: undefined },
      ],
    })
  })

  it('no guarda un "Entregó" sin nota', async () => {
    renderModal()
    const ana = await screen.findByRole('radiogroup', { name: /Estado de ANA/i })
    fireEvent.click(within(ana).getByRole('radio', { name: 'Entregó' }))
    fireEvent.click(screen.getByRole('button', { name: /Guardar registro/i }))
    await new Promise((r) => setTimeout(r, 0))
    expect(recordItemScores).not.toHaveBeenCalled()
  })
})
