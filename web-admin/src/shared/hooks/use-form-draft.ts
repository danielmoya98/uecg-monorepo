import { useCallback, useEffect, useRef, useState } from 'react'
import type { FieldValues, UseFormReturn } from 'react-hook-form'
import { clearDraft, readDraft, writeDraft, type DraftScope, type FormDraft } from '@/shared/lib/form-draft'

const AUTOSAVE_MS = 800

interface Options<T extends FieldValues, C> {
  /** Única por formulario y persona. `null` = no hay dónde guardar. */
  draftKey: string | null
  scope: DraftScope
  methods: Pick<UseFormReturn<T, C>, 'getValues' | 'watch' | 'reset'>
  step: number
  /** Qué valores guardar (por defecto, todos los del formulario). */
  snapshot?: () => T
  /** Algo elegido fuera del formulario que también hay que recuperar. */
  extra?: string
  /** Solo se guarda con cambios (`formState.isDirty`) y mientras no se haya enviado. */
  active: boolean
}

/**
 * Guarda solo, en este navegador, lo que se va escribiendo en un formulario largo. Si al
 * abrirlo hay un borrador, `pending` lo ofrece (ver `DraftPrompt`) y no se pisa hasta
 * que la persona elija continuar o empezar de nuevo.
 */
export function useFormDraft<T extends FieldValues, C = unknown>({ draftKey, scope, methods, step, snapshot, extra, active }: Options<T, C>) {
  const [pending, setPending] = useState<FormDraft<T> | null>(() => (draftKey ? readDraft<T>(scope, draftKey) : null))
  const [savedAt, setSavedAt] = useState<number | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const enabled = active && !!draftKey && !pending
  const { getValues, watch, reset } = methods
  const snapshotRef = useRef(snapshot)
  useEffect(() => {
    snapshotRef.current = snapshot
  })

  const save = useCallback(() => {
    clearTimeout(timer.current)
    if (!draftKey) return false
    const now = Date.now()
    const ok = writeDraft(scope, draftKey, { savedAt: now, step, values: snapshotRef.current?.() ?? getValues(), extra })
    setSavedAt(ok ? now : null)
    return ok
  }, [draftKey, scope, step, extra, getValues])

  // También al cambiar de paso: `save` cambia con él.
  useEffect(() => {
    if (!enabled) return
    const schedule = () => {
      clearTimeout(timer.current)
      timer.current = setTimeout(save, AUTOSAVE_MS)
    }
    schedule()
    const subscription = watch(schedule)
    return () => {
      subscription.unsubscribe()
      clearTimeout(timer.current)
    }
  }, [enabled, save, watch])

  return {
    pending,
    savedAt: enabled ? savedAt : null,
    save,
    /** Carga el borrador como cambios sin guardar y devuelve el paso donde se quedó. */
    restore: () => {
      if (!pending) return 1
      reset(pending.values, { keepDefaultValues: true })
      setPending(null)
      return pending.step
    },
    clear: () => {
      clearTimeout(timer.current)
      if (draftKey) clearDraft(scope, draftKey)
      setPending(null)
      setSavedAt(null)
    },
  }
}
