import { createContext } from 'react'
import { create } from 'zustand'

/**
 * Aviso de cambios sin guardar (DECISIONES_UX §12). Cada formulario con cambios se
 * registra aquí; el drawer que lo contiene (✕, Esc, clic afuera), la navegación del
 * panel y el cierre de la pestaña preguntan antes de descartarlos.
 */

export type UnsavedChoice = 'save' | 'discard' | 'stay'

export interface UnsavedSource {
  /** Drawer que lo contiene (`useId` de DrawerShell) o `page`. */
  scope: string
  /** Qué se está editando: «la materia», «la planilla de notas». */
  label: string
  /**
   * Guarda y resuelve `true` si quedó guardado. En drawers puede resolver `false`:
   * el propio formulario cierra el drawer al terminar.
   */
  save?: () => Promise<boolean>
  /** `save` solo deja un borrador: el botón lo dice. */
  savesDraft?: boolean
  /** Al elegir salir sin guardar (p. ej. borrar el borrador). */
  discard?: () => void
}

interface Ask {
  label: string
  canSave: boolean
  savesDraft?: boolean
  /** Dentro de un drawer el botón dice «Guardar»; al salir de la página, «Guardar y salir». */
  leaving: 'drawer' | 'page'
  resolve: (c: UnsavedChoice) => void
}

interface State {
  sources: Record<string, UnsavedSource>
  ask: Ask | null
}

export const useUnsavedStore = create<State>(() => ({ sources: {}, ask: null }))

/** Ámbito de los formularios de un drawer (lo provee DrawerShell). */
export const UnsavedScopeContext = createContext<string>('page')

export function registerUnsaved(id: string, source: UnsavedSource) {
  useUnsavedStore.setState((s) => ({ sources: { ...s.sources, [id]: source } }))
}

export function unregisterUnsaved(id: string) {
  useUnsavedStore.setState((s) => {
    if (!(id in s.sources)) return s
    const next = { ...s.sources }
    delete next[id]
    return { sources: next }
  })
}

/** Fuentes con cambios; con `scope`, solo las de ese drawer. */
export function dirtySources(scope?: string): [string, UnsavedSource][] {
  return Object.entries(useUnsavedStore.getState().sources).filter(([, s]) => !scope || s.scope === scope)
}

export function discardSources(scope?: string) {
  for (const [id, source] of dirtySources(scope)) {
    source.discard?.()
    unregisterUnsaved(id)
  }
}

/** Muestra el diálogo «Tienes cambios sin guardar» y resuelve la elección. */
export function askUnsaved(opts: Omit<Ask, 'resolve'>): Promise<UnsavedChoice> {
  return new Promise((resolve) => {
    // Si ya hay uno abierto (doble clic en ✕), el anterior se resuelve como «seguir editando».
    useUnsavedStore.getState().ask?.resolve('stay')
    useUnsavedStore.setState({ ask: { ...opts, resolve } })
  })
}

export function answerUnsaved(choice: UnsavedChoice) {
  const ask = useUnsavedStore.getState().ask
  useUnsavedStore.setState({ ask: null })
  ask?.resolve(choice)
}

/** Une las etiquetas: «la materia», «la materia y la planilla». */
export function joinLabels(sources: UnsavedSource[]): string {
  const labels = [...new Set(sources.map((s) => s.label))]
  return labels.length <= 1 ? (labels[0] ?? 'este formulario') : `${labels.slice(0, -1).join(', ')} y ${labels.at(-1)}`
}

/**
 * Antes de cerrar un drawer: pregunta si hay cambios. Devuelve `true` si puede cerrarse ya.
 * Con «Guardar» lanza el guardado y no cierra: el formulario cierra al terminar bien.
 */
export async function confirmDrawerClose(scope: string): Promise<boolean> {
  const sources = dirtySources(scope).map(([, s]) => s)
  if (sources.length === 0) return true
  const saver = sources.find((s) => s.save)
  const choice = await askUnsaved({ label: joinLabels(sources), canSave: !!saver, leaving: 'drawer' })
  if (choice === 'discard') {
    discardSources(scope)
    return true
  }
  if (choice === 'save' && saver?.save) return saver.save()
  return false
}

/**
 * Ejecuta `go` (cambiar de pestaña, de curso…) si no hay cambios; si los hay, pregunta antes.
 * Sin cambios es inmediato (sin esperar una promesa).
 */
export function leaveThen(go: () => void) {
  if (dirtySources().length === 0) return go()
  void shouldBlockLeaving().then((blocked) => {
    if (!blocked) go()
  })
}

/** Antes de salir de la página: `true` bloquea la navegación. */
export async function shouldBlockLeaving(): Promise<boolean> {
  const sources = dirtySources().map(([, s]) => s)
  if (sources.length === 0) return false
  const canSave = sources.every((s) => s.save)
  const choice = await askUnsaved({ label: joinLabels(sources), canSave, savesDraft: sources.every((s) => s.savesDraft), leaving: 'page' })
  if (choice === 'stay') return true
  if (choice === 'discard') {
    discardSources()
    return false
  }
  try {
    const results = await Promise.all(sources.map((s) => s.save!()))
    return !results.every(Boolean)
  } catch {
    return true
  }
}

/**
 * Guardado desde el aviso para un formulario de react-hook-form: valida (si falla, los
 * errores quedan a la vista y se sigue editando) y envía. `submit` resuelve `true` si
 * quedó guardado; en drawers puede no devolver nada: el formulario cierra solo al terminar.
 */
export function formSaver<T>(
  handleSubmit: (onValid: (data: T) => unknown) => (e?: never) => Promise<void>,
  submit: (data: T) => unknown,
): () => Promise<boolean> {
  return async () => {
    let ok = false
    await handleSubmit(async (data) => {
      ok = (await submit(data)) === true
    })()
    return ok
  }
}
