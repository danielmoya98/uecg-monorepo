import type { QueryClient, QueryKey } from '@tanstack/react-query'
import { toast } from 'sonner'

type Row = { id: string } & Record<string, unknown>
type Snapshot = Array<[QueryKey, unknown]>

/** Aplica `patch` a la fila `id` en una lista cacheada (arreglo o `{ data: [...] , meta }`). */
function patchList(data: unknown, id: string, patch: Record<string, unknown>): unknown {
  const apply = (list: Row[]) => list.map((r) => (r?.id === id ? { ...r, ...patch } : r))
  if (Array.isArray(data)) return apply(data as Row[])
  const d = data as { data?: unknown } | undefined
  if (d && Array.isArray(d.data)) return { ...d, data: apply(d.data as Row[]) }
  return data
}

/**
 * Actualización optimista de una fila en todas las listas cacheadas bajo `listKey`
 * (todas las páginas y filtros). Devuelve una función que deshace el cambio local.
 */
export async function patchRowOptimistically(
  qc: QueryClient,
  listKey: QueryKey,
  id: string,
  patch: Record<string, unknown>,
): Promise<() => void> {
  await qc.cancelQueries({ queryKey: listKey })
  const snapshot: Snapshot = qc.getQueriesData({ queryKey: listKey })
  qc.setQueriesData({ queryKey: listKey }, (old: unknown) => patchList(old, id, patch))
  return () => snapshot.forEach(([key, value]) => qc.setQueryData(key, value))
}

/** Aviso de éxito con botón «Deshacer» (6 s). */
export function toastWithUndo(message: string, onUndo: () => void, description?: string) {
  toast.success(message, {
    description,
    duration: 6000,
    action: { label: 'Deshacer', onClick: onUndo },
  })
}

/**
 * Regla de Deshacer (DECISIONES_UX §2.2): acciones reversibles y sin efectos externos se
 * guardan al instante, sin confirmación previa, y el aviso ofrece «Deshacer» 6 s con el
 * nombre del registro. `undo` ejecuta la acción inversa; si falla, se avisa.
 */
export function offerUndo({
  message,
  description,
  undo,
  undoneMessage = 'Se deshizo el cambio',
}: {
  message: string
  description?: string
  undo: () => Promise<unknown>
  undoneMessage?: string
}) {
  toastWithUndo(
    message,
    () => {
      undo().then(
        () => toast.info(undoneMessage),
        () => toast.error('No se pudo deshacer. Revisa el registro y corrígelo a mano.'),
      )
    },
    description,
  )
}
