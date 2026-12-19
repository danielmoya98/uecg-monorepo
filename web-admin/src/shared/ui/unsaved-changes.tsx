import { useBlocker } from '@tanstack/react-router'
import { AlertTriangle } from 'lucide-react'
import { answerUnsaved, dirtySources, shouldBlockLeaving, useUnsavedStore } from '@/shared/lib/unsaved-changes'
import { Dialog } from './dialog'
import { Button } from './button'

/** Diálogo «Tienes cambios sin guardar». Se monta una vez en la raíz de la app. */
export function UnsavedChangesDialog() {
  const ask = useUnsavedStore((s) => s.ask)
  if (!ask) return null
  return (
    <Dialog
      open
      onOpenChange={(v) => !v && answerUnsaved('stay')}
      role="alertdialog"
      tone="default"
      size="sm"
      icon={<AlertTriangle className="w-4 h-4" />}
      title="Tienes cambios sin guardar"
      description={`Hiciste cambios en ${ask.label}. Si ${ask.leaving === 'drawer' ? 'cierras' : 'sales'} sin guardar, se pierden.`}
      footer={
        <>
          <Button variant="ghost" onClick={() => answerUnsaved('stay')} autoFocus={!ask.canSave}>
            Seguir editando
          </Button>
          <Button variant="danger" onClick={() => answerUnsaved('discard')}>
            {ask.leaving === 'drawer' ? 'Cerrar sin guardar' : 'Salir sin guardar'}
          </Button>
          {ask.canSave && (
            <Button variant="primary" onClick={() => answerUnsaved('save')} autoFocus>
              {ask.leaving === 'drawer' ? 'Guardar' : ask.savesDraft ? 'Guardar borrador y salir' : 'Guardar y salir'}
            </Button>
          )}
        </>
      }
    />
  )
}

/**
 * Protege la navegación del panel y el cierre o recarga de la pestaña mientras haya
 * cambios sin guardar. Va dentro del layout autenticado (necesita el router).
 */
export function UnsavedChangesGuard() {
  useBlocker({
    shouldBlockFn: shouldBlockLeaving,
    // El navegador muestra su propio aviso (no deja personalizar el texto).
    enableBeforeUnload: () => dirtySources().length > 0,
  })
  return null
}
