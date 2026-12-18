import { pickOption } from '@/shared/tests/pick-option'
import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

const updateStatus = vi.fn().mockResolvedValue({})
vi.mock('@/features/enrollments/api/enrollments.service', () => ({
  EnrollmentsService: { updateStatus: (...a: unknown[]) => updateStatus(...a) },
}))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

import WithdrawStudentDrawer from '../WithdrawStudentDrawer'
import type { StudentRow } from '../../types/student-row'

const row = { id: 'enr-1', studentName: 'ROJAS ANA', ci: '123' } as unknown as StudentRow

function setup() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <WithdrawStudentDrawer isOpen onClose={vi.fn()} enrollment={row} />
    </QueryClientProvider>,
  )
}

function fill(reason: string, name: string) {
  pickOption(screen.getByRole('combobox'), reason)
  fireEvent.change(screen.getByPlaceholderText(/nombre completo/i), { target: { value: name } })
  fireEvent.click(screen.getByRole('button', { name: /confirmar retiro/i }))
}

describe('WithdrawStudentDrawer', () => {
  it('un traspaso se registra como TRASLADO con su motivo', async () => {
    updateStatus.mockClear()
    setup()
    fill('TRASPASO A OTRO ESTABLECIMIENTO', 'rojas ana')
    await waitFor(() =>
      expect(updateStatus).toHaveBeenCalledWith('enr-1', 'TRASLADO', 'TRASPASO A OTRO ESTABLECIMIENTO'),
    )
  })

  it('otro motivo se registra como RETIRADO', async () => {
    updateStatus.mockClear()
    setup()
    fill('PROBLEMAS DE SALUD', 'ROJAS ANA')
    await waitFor(() => expect(updateStatus).toHaveBeenCalledWith('enr-1', 'RETIRADO', 'PROBLEMAS DE SALUD'))
  })
})
