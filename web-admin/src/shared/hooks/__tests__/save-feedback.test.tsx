import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, act, renderHook } from '@testing-library/react'
import '@testing-library/jest-dom'
import { Button } from '@/shared/ui/button'
import { useSaveFeedback, useSaveAndClose, SAVED_FLASH_MS, SAVED_CLOSE_MS } from '@/shared/hooks/use-save-feedback'

describe('estados del botón de guardar (paso 10)', () => {
  afterEach(() => vi.useRealTimers())

  it('Guardar → Guardando… → ✓ Guardado', () => {
    const { rerender } = render(<Button>Guardar</Button>)
    expect(screen.getByRole('button')).toHaveTextContent('Guardar')

    rerender(<Button loading loadingText="Guardando…">Guardar</Button>)
    expect(screen.getByRole('button')).toHaveTextContent('Guardando…')
    expect(screen.getByRole('button')).toBeDisabled()

    rerender(<Button saved>Guardar</Button>)
    expect(screen.getByRole('status')).toHaveTextContent('Guardado')
    // No se puede volver a enviar mientras se ve la confirmación.
    expect(screen.getByRole('button')).toBeDisabled()
  })

  it('useSaveFeedback muestra «guardado» 1,5 s y vuelve a normal', async () => {
    vi.useFakeTimers()
    const { result } = renderHook(() => useSaveFeedback())
    await act(async () => {
      await result.current.track(Promise.resolve('ok'))
    })
    expect(result.current.status).toBe('saved')
    act(() => vi.advanceTimersByTime(SAVED_FLASH_MS))
    expect(result.current.status).toBe('idle')
  })

  it('si falla, vuelve a normal sin «guardado»', async () => {
    const { result } = renderHook(() => useSaveFeedback())
    let value: unknown = 'x'
    await act(async () => {
      value = await result.current.track(Promise.reject(new Error('red')))
    })
    expect(value).toBeUndefined()
    expect(result.current.status).toBe('idle')
  })

  it('useSaveAndClose cierra el drawer después de mostrar «guardado»', () => {
    vi.useFakeTimers()
    const onClose = vi.fn()
    const { result, rerender } = renderHook(({ open }) => useSaveAndClose(open, onClose), {
      initialProps: { open: true },
    })
    act(() => result.current.done())
    expect(result.current.saved).toBe(true)
    expect(onClose).not.toHaveBeenCalled()
    act(() => vi.advanceTimersByTime(SAVED_CLOSE_MS))
    expect(onClose).toHaveBeenCalledTimes(1)

    // Al cerrar y volver a abrir no queda «guardado».
    rerender({ open: false })
    rerender({ open: true })
    expect(result.current.saved).toBe(false)
  })

  it('cerrar a mano descarta el cierre pendiente', () => {
    vi.useFakeTimers()
    const onClose = vi.fn()
    const { result, rerender } = renderHook(({ open }) => useSaveAndClose(open, onClose), {
      initialProps: { open: true },
    })
    act(() => result.current.done())
    rerender({ open: false })
    rerender({ open: true })
    act(() => vi.advanceTimersByTime(SAVED_CLOSE_MS * 2))
    expect(onClose).not.toHaveBeenCalled()
  })
})
