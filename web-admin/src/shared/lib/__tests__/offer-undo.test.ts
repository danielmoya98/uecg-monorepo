import { describe, it, expect, vi, beforeEach } from 'vitest'

const success = vi.fn()
const info = vi.fn()
const error = vi.fn()
vi.mock('sonner', () => ({ toast: { success: (...a: unknown[]) => success(...a), info: (...a: unknown[]) => info(...a), error: (...a: unknown[]) => error(...a) } }))

import { offerUndo } from '@/shared/lib/optimistic'

const clickUndo = () => (success.mock.calls.at(-1)![1] as { action: { onClick: () => void } }).action.onClick()

beforeEach(() => {
  success.mockClear()
  info.mockClear()
  error.mockClear()
})

describe('Deshacer (paso 14)', () => {
  it('avisa con el nombre del registro y ofrece «Deshacer» 6 s', () => {
    offerUndo({ message: 'Feriado «Carnaval» eliminado', undo: () => Promise.resolve() })
    const [message, opts] = success.mock.calls[0] as [string, { duration: number; action: { label: string } }]
    expect(message).toBe('Feriado «Carnaval» eliminado')
    expect(opts.duration).toBe(6000)
    expect(opts.action.label).toBe('Deshacer')
  })

  it('«Deshacer» ejecuta la acción inversa y confirma', async () => {
    const undo = vi.fn().mockResolvedValue(undefined)
    offerUndo({ message: 'x', undo, undoneMessage: 'Feriado «Carnaval» restaurado' })
    clickUndo()
    await vi.waitFor(() => expect(info).toHaveBeenCalledWith('Feriado «Carnaval» restaurado'))
    expect(undo).toHaveBeenCalledTimes(1)
  })

  it('si deshacer falla, lo dice', async () => {
    offerUndo({ message: 'x', undo: () => Promise.reject(new Error('red')) })
    clickUndo()
    await vi.waitFor(() => expect(error).toHaveBeenCalled())
    expect(info).not.toHaveBeenCalled()
  })
})
