import { describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react'
import { Stepper } from '../stepper'
import { useFormSteps } from '@/shared/hooks/use-form-steps'

const STEPS = [
  { id: 1, title: 'Identidad' },
  { id: 2, title: 'Dirección' },
  { id: 3, title: 'Tutores' },
]

describe('Stepper', () => {
  it('marca el paso actual y los listos, y solo deja pulsar los permitidos', () => {
    const onStepClick = vi.fn()
    render(<Stepper steps={STEPS} current={2} onStepClick={onStepClick} canGoTo={(id) => id <= 2} />)
    expect(document.querySelector('[aria-current="step"]')).toHaveTextContent('Paso 2 de 3Dirección')
    const buttons = screen.getAllByRole('button')
    expect(buttons).toHaveLength(1)
    expect(buttons[0]).toHaveTextContent('Identidad(listo)')
    fireEvent.click(buttons[0])
    expect(onStepClick).toHaveBeenCalledWith(1)
  })
})

describe('useFormSteps', () => {
  it('valida al avanzar, vuelve sin validar y se queda en el primer paso con error', async () => {
    const validate = vi.fn((step: number) => step !== 2)
    const { result } = renderHook(() => useFormSteps({ count: 4, validate }))
    act(() => result.current.show(4))
    act(() => result.current.back())
    expect(result.current.step).toBe(3)
    expect(validate).not.toHaveBeenCalled()

    act(() => result.current.show(1))
    await act(() => result.current.goTo(4))
    expect(result.current.step).toBe(2)
    expect(validate.mock.calls).toEqual([[1], [2]])
    expect(result.current.canGoTo(4)).toBe(true)
  })
})
