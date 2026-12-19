/**
 * Borradores de formularios largos. Se guardan solo en este navegador y tienen datos
 * personales: vencen solos y se borran al enviar, al descartarlos y al cerrar sesión.
 */
const PREFIX = 'uecg_draft:'
const MAX_AGE_MS = 3 * 24 * 60 * 60 * 1000

/** `browser`: sobrevive a cerrar la pestaña. `tab`: solo a recargarla (equipos de familias). */
export type DraftScope = 'browser' | 'tab'

export interface FormDraft<T> {
  savedAt: number
  step: number
  values: T
  /** Algo elegido fuera del formulario (p. ej. la gestión). */
  extra?: string
}

const storageOf = (scope: DraftScope) => (scope === 'browser' ? localStorage : sessionStorage)

export function clearDraft(scope: DraftScope, key: string) {
  try {
    storageOf(scope).removeItem(PREFIX + key)
  } catch {
    // Almacenamiento bloqueado: no hay nada guardado.
  }
}

export function readDraft<T>(scope: DraftScope, key: string): FormDraft<T> | null {
  try {
    const raw = storageOf(scope).getItem(PREFIX + key)
    if (!raw) return null
    const draft = JSON.parse(raw) as FormDraft<T>
    const fresh = typeof draft?.savedAt === 'number' && Date.now() - draft.savedAt < MAX_AGE_MS
    if (fresh && draft.values && typeof draft.values === 'object') return draft
  } catch {
    // Dañado: se descarta abajo.
  }
  clearDraft(scope, key)
  return null
}

/** `false` si el navegador no deja guardar (modo privado, sin espacio). */
export function writeDraft<T>(scope: DraftScope, key: string, draft: FormDraft<T>): boolean {
  try {
    storageOf(scope).setItem(PREFIX + key, JSON.stringify(draft))
    return true
  } catch {
    return false
  }
}

/** Al cerrar sesión: en un equipo compartido no deben quedar datos de estudiantes. */
export function clearAllDrafts() {
  for (const scope of ['browser', 'tab'] as const) {
    try {
      const storage = storageOf(scope)
      for (const key of Object.keys(storage)) if (key.startsWith(PREFIX)) storage.removeItem(key)
    } catch {
      // Almacenamiento bloqueado.
    }
  }
}
