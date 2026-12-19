import { useContext, useEffect, useId, useRef } from 'react'
import { registerUnsaved, unregisterUnsaved, UnsavedScopeContext } from '@/shared/lib/unsaved-changes'

interface Options {
  /** Qué se está editando, en minúsculas: «la materia», «la configuración de asistencia». */
  label: string
  /** Guardar desde el aviso; resuelve `true` si quedó guardado. Sin él, solo se ofrece descartar. */
  save?: () => Promise<boolean>
  /** `save` solo deja un borrador para continuar después. */
  savesDraft?: boolean
  /** Al elegir salir sin guardar (p. ej. borrar el borrador). */
  discard?: () => void
}

/**
 * Marca un formulario con cambios sin guardar. Dentro de un DrawerShell protege su ✕, Esc
 * y el clic afuera; en cualquier lugar, la navegación del panel y el cierre de la pestaña.
 *
 *   useUnsavedChanges(formState.isDirty, { label: 'la materia', save })
 */
export function useUnsavedChanges(dirty: boolean, { label, save, savesDraft, discard }: Options) {
  const id = useId()
  const scope = useContext(UnsavedScopeContext)
  const saveRef = useRef(save)
  const discardRef = useRef(discard)
  useEffect(() => {
    saveRef.current = save
    discardRef.current = discard
  })
  const hasSave = !!save

  useEffect(() => {
    if (!dirty) return
    registerUnsaved(id, {
      scope,
      label,
      save: hasSave ? () => saveRef.current!() : undefined,
      savesDraft,
      discard: () => discardRef.current?.(),
    })
    return () => unregisterUnsaved(id)
  }, [dirty, id, scope, label, hasSave, savesDraft])
}
