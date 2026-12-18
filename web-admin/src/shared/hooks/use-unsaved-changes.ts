import { useContext, useEffect, useId, useRef } from 'react'
import { registerUnsaved, unregisterUnsaved, UnsavedScopeContext } from '@/shared/lib/unsaved-changes'

interface Options {
  /** Qué se está editando, en minúsculas: «la materia», «la configuración de asistencia». */
  label: string
  /** Guardar desde el aviso; resuelve `true` si quedó guardado. Sin él, solo se ofrece descartar. */
  save?: () => Promise<boolean>
}

/**
 * Marca un formulario con cambios sin guardar. Dentro de un DrawerShell protege su ✕, Esc
 * y el clic afuera; en cualquier lugar, la navegación del panel y el cierre de la pestaña.
 *
 *   useUnsavedChanges(formState.isDirty, { label: 'la materia', save })
 */
export function useUnsavedChanges(dirty: boolean, { label, save }: Options) {
  const id = useId()
  const scope = useContext(UnsavedScopeContext)
  const saveRef = useRef(save)
  useEffect(() => {
    saveRef.current = save
  })
  const hasSave = !!save

  useEffect(() => {
    if (!dirty) return
    registerUnsaved(id, { scope, label, save: hasSave ? () => saveRef.current!() : undefined })
    return () => unregisterUnsaved(id)
  }, [dirty, id, scope, label, hasSave])
}
