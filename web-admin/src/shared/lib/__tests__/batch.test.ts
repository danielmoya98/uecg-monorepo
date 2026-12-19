import { beforeEach, describe, expect, it, vi } from 'vitest'
import { toast } from 'sonner'
import { BatchSkip, collectBatch, describeFailures, runBatch, runPool } from '../batch'

vi.mock('sonner', () => ({
  toast: { loading: vi.fn(), success: vi.fn(), warning: vi.fn(), error: vi.fn(), info: vi.fn() },
}))

const apiFail = (message: string) => ({ response: { status: 400, data: { error: { message } } } })
const lastCall = (fn: unknown) => vi.mocked(fn as (...a: unknown[]) => unknown).mock.calls.at(-1) as [string, Record<string, never>]

describe('runPool', () => {
  it('no pasa de 4 a la vez, conserva el orden y sigue aunque uno falle', async () => {
    let active = 0
    let peak = 0
    const progress = vi.fn()
    const out = await runPool([5, 1, 4, 2, 3, 0], async (n) => {
      peak = Math.max(peak, ++active)
      await new Promise((r) => setTimeout(r, n * 3))
      active--
      if (n === 4) throw new Error('x')
      return n * 10
    }, progress)
    expect(peak).toBe(4)
    expect(out.done.map((d) => d.result)).toEqual([50, 10, 20, 30, 0])
    expect(out.failed.map((f) => f.item)).toEqual([4])
    expect(progress).toHaveBeenLastCalledWith(6, 6)
  })
})

describe('describeFailures', () => {
  it('agrupa por motivo y resume los nombres', () => {
    const error = apiFail('Esta solicitud ya fue resuelta.')
    const text = describeFailures([
      { name: 'Ana', error }, { name: 'Luis', error }, { name: 'Eva', error }, { name: 'Iván', error },
      { name: 'Rosa', error: new BatchSkip('con cursos a cargo') },
    ])
    expect(text).toBe('Ana, Luis y 2 más: Esta solicitud ya fue resuelta. (1 más por otros motivos)')
  })
})

describe('runBatch', () => {
  beforeEach(() => vi.clearAllMocks())
  const items = [{ id: 'a' }, { id: 'b' }, { id: 'c' }]
  const base = { items, nameOf: (i: { id: string }) => i.id, progress: 'Marcando', success: (n: number) => `${n} listos` }

  it('«Deshacer» solo revierte lo que sí se hizo', async () => {
    const undo = vi.fn().mockResolvedValue(undefined)
    const refresh = vi.fn()
    const out = await runBatch({
      ...base, undo, refresh,
      run: async (i) => { if (i.id === 'b') throw apiFail('Ya estaba cerrado.') },
    })
    expect(out.failed).toHaveLength(1)
    const [title, options] = lastCall(toast.warning) as unknown as [string, { description: string; action: { onClick: (e: object) => void } }]
    expect(title).toBe('2 listos · 1 con error')
    expect(options.description).toBe('b: Ya estaba cerrado.')

    options.action.onClick({ preventDefault: vi.fn() })
    await vi.waitFor(() => expect(toast.info).toHaveBeenCalled())
    expect(undo.mock.calls.map(([i]) => i.id)).toEqual(['a', 'c'])
    expect(refresh).toHaveBeenCalledTimes(2)
  })

  it('sin acción inversa no ofrece deshacer, y si todos fallan lo dice', async () => {
    await runBatch({ ...base, run: async () => 1 })
    expect((lastCall(toast.success)[1] as { action?: unknown }).action).toBeUndefined()
    await runBatch({ ...base, run: async () => { throw apiFail('La campaña está cerrada.') } })
    expect(lastCall(toast.error)[0]).toBe('No se pudo completar en ninguno de los 3')
  })

  it('sin elementos no hace nada', async () => {
    const run = vi.fn()
    await runBatch({ ...base, items: [], run })
    expect(run).not.toHaveBeenCalled()
    expect(toast.loading).not.toHaveBeenCalled()
  })
})

describe('collectBatch', () => {
  beforeEach(() => vi.clearAllMocks())
  it('sigue con los demás si uno falla y lanza el error si fallan todos', async () => {
    const rows = await collectBatch([1, 2], String, async (n) => { if (n === 1) throw apiFail('Sin notas.'); return n })
    expect(rows.map((r) => r.item)).toEqual([2])
    expect(lastCall(toast.warning)[0]).toBe('El documento salió sin 1 persona')
    const error = apiFail('Sin permiso.')
    await expect(collectBatch([1], String, () => Promise.reject(error))).rejects.toBe(error)
  })
})
