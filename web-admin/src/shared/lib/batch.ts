import { toast } from 'sonner'
import { apiErrorMessage, asApiError } from '@/shared/api/api-error'
import { logger } from '@/shared/utils/logger'

/** Pedidos simultáneos: rápido sin acercarse al límite de la API (600 por minuto). */
const CONCURRENCY = 4

export interface PoolResult<T, R> {
  /** En el orden en que se eligieron, no en el que respondió la API. */
  done: { item: T; result: R }[]
  failed: { item: T; error: unknown }[]
}

/** Ejecuta `run` por cada elemento, de 4 en 4. Un fallo no detiene a los demás. */
export async function runPool<T, R>(
  items: readonly T[],
  run: (item: T) => Promise<R>,
  onProgress?: (done: number, total: number) => void,
): Promise<PoolResult<T, R>> {
  const slots: ({ ok: true; result: R } | { ok: false; error: unknown })[] = new Array(items.length)
  let next = 0
  let finished = 0
  const worker = async () => {
    while (next < items.length) {
      const i = next++
      try {
        slots[i] = { ok: true, result: await run(items[i]) }
      } catch (error) {
        slots[i] = { ok: false, error }
      }
      onProgress?.(++finished, items.length)
    }
  }
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, items.length) }, worker))

  const out: PoolResult<T, R> = { done: [], failed: [] }
  slots.forEach((slot, i) => {
    if (slot.ok) out.done.push({ item: items[i], result: slot.result })
    else out.failed.push({ item: items[i], error: slot.error })
  })
  return out
}

/** Motivo propio, ya escrito para el usuario, de que un elemento quede fuera del lote. */
export class BatchSkip extends Error {}

const errorText = (error: unknown) =>
  error instanceof BatchSkip ? error.message : apiErrorMessage(asApiError(error), 'No se pudo completar')

/** «Ana Choque, Luis Flores y 3 más: ya fue resuelta». Agrupa por motivo, del más común al menos. */
export function describeFailures(failed: { name: string; error: unknown }[]): string {
  const groups = new Map<string, string[]>()
  for (const { name, error } of failed) {
    const text = errorText(error)
    groups.set(text, [...(groups.get(text) ?? []), name])
  }
  const [[reason, names], ...others] = [...groups].sort((a, b) => b[1].length - a[1].length)
  const who = names.length > 3 ? `${names.slice(0, 2).join(', ')} y ${names.length - 2} más` : names.join(', ')
  const rest = others.reduce((n, [, g]) => n + g.length, 0)
  return `${who}: ${reason}${rest ? ` (${rest} más por otros motivos)` : ''}`
}

export interface BatchOptions<T, R> {
  items: readonly T[]
  nameOf: (item: T) => string
  run: (item: T) => Promise<R>
  /** Mientras trabaja: «Marcando el folder». */
  progress: string
  /** Al terminar: `n => n + ' folders marcados'`. */
  success: (count: number) => string
  /** Detalle del aviso final (p. ej. lo que se dejó fuera). */
  description?: string
  /** Acción inversa: solo para lo reversible y sin efectos externos (DECISIONES_UX §2.2). */
  undo?: (item: T) => Promise<unknown>
  undoneMessage?: string
  /** Refrescar las listas; se llama al terminar y después de deshacer. */
  refresh?: () => unknown
}

let sequence = 0

/**
 * Acción en lote sobre el endpoint individual (mismos permisos y auditoría): un solo aviso
 * que cuenta el avance, dice quién falló y por qué, y ofrece «Deshacer» si se puede.
 */
export async function runBatch<T, R>(options: BatchOptions<T, R>): Promise<PoolResult<T, R>> {
  const { items, nameOf, run, progress, success, description, undo, undoneMessage, refresh } = options
  const id = `batch-${++sequence}`
  const total = items.length
  if (!total) return { done: [], failed: [] }

  const step = (label: string) => (n: number) => toast.loading(label, { id, description: `${n} de ${total}`, action: undefined })
  step(progress)(0)
  const outcome = await runPool(items, run, step(progress))
  refresh?.()

  const { done, failed } = outcome
  failed.forEach((f) => logger.error(`${progress}:`, f.error))

  const undoAll = async () => {
    toast.loading('Deshaciendo…', { id, description: undefined, action: undefined })
    const reverted = await runPool(done, ({ item }) => undo!(item))
    refresh?.()
    if (!reverted.failed.length) {
      toast.info(undoneMessage ?? 'Se deshizo el cambio', { id, description: undefined, action: undefined, duration: 4000 })
      return
    }
    toast.error(`No se pudo deshacer en ${reverted.failed.length} de ${done.length}`, {
      id,
      description: describeFailures(reverted.failed.map((f) => ({ name: nameOf(f.item.item), error: f.error }))),
      action: undefined,
      duration: 10000,
    })
  }
  // El aviso se reutiliza al deshacer: sin preventDefault, el clic lo cerraría.
  const action = undo && done.length
    ? { label: 'Deshacer', onClick: (e: { preventDefault: () => void }) => { e.preventDefault(); void undoAll() } }
    : undefined

  if (!failed.length) {
    toast.success(success(done.length), { id, description, action, duration: 6000 })
  } else {
    const detail = describeFailures(failed.map((f) => ({ name: nameOf(f.item), error: f.error })))
    if (done.length) toast.warning(`${success(done.length)} · ${failed.length} con error`, { id, description: detail, action, duration: 12000 })
    else toast.error(failed.length === 1 ? 'No se pudo completar' : `No se pudo completar en ninguno de los ${failed.length}`, { id, description: detail, action: undefined, duration: 12000 })
  }
  return outcome
}

/**
 * Datos para un PDF de varias personas: si alguno falla, el documento sale con los demás y se
 * avisa quién falta; si fallan todos, lanza el primer error.
 */
export async function collectBatch<T, R>(
  items: readonly T[],
  nameOf: (item: T) => string,
  load: (item: T) => Promise<R>,
  report?: (done: number, total: number) => void,
): Promise<{ item: T; result: R }[]> {
  const { done, failed } = await runPool(items, load, report)
  if (!done.length && failed.length) throw failed[0].error
  if (failed.length) {
    toast.warning(`El documento salió sin ${plural(failed.length, 'persona', 'personas')}`, {
      description: describeFailures(failed.map((f) => ({ name: nameOf(f.item), error: f.error }))),
      duration: 12000,
    })
  }
  return done
}

/** Recorta al máximo por documento y lo avisa. */
export function capBatch<T>(items: readonly T[], max: number): T[] {
  if (items.length > max) toast.warning(`Se incluirán los primeros ${max} de ${items.length} elegidos (máximo por documento).`)
  return items.slice(0, max)
}

/** `plural(3, 'folder', 'folders')` → «3 folders». */
export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/** Fecha local para nombres de archivo: 2026-12-19. */
export const fileDay = (now = new Date()) =>
  `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
