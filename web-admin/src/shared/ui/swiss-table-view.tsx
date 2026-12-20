import { useCallback, useId, useMemo, useRef, useSyncExternalStore } from 'react'
import { useAuthStore } from '@/features/auth/store/auth.store'
import { hideableColumns, useTableView } from '@/shared/lib/table-view'
import { TableViewMenu } from './table-view-menu'

interface SwissTableViewProps {
  /** Identifica la tabla para recordar sus columnas. */
  viewId: string
  fixedColumns?: string[]
}

/**
 * Botón «Vista» de `SwissTableContainer`. Lee las columnas del encabezado ya dibujado y las
 * oculta con una regla CSS por posición: así sirve para cualquier tabla sin tocar sus filas.
 */
export function SwissTableView({ viewId, fixedColumns }: SwissTableViewProps) {
  const userId = useAuthStore((s) => s.user?.id) ?? 'local'
  const view = useTableView(userId, viewId)
  const scope = useId()
  const marker = useRef<HTMLDivElement>(null)

  // Las columnas cambian con el rol, la pestaña o la selección: se siguen desde el DOM.
  const subscribe = useCallback((notify: () => void) => {
    const container = marker.current?.parentElement
    if (!container) return () => {}
    const observer = new MutationObserver(notify)
    observer.observe(container, { childList: true, subtree: true })
    return () => observer.disconnect()
  }, [])
  const headers = useSyncExternalStore(subscribe, () =>
    JSON.stringify(
      [...(marker.current?.parentElement?.querySelectorAll(':scope > table > thead > tr:last-child > th') ?? [])].map(
        (th) => th.textContent ?? '',
      ),
    ),
  )
  const columns = useMemo(() => hideableColumns(JSON.parse(headers) as string[], fixedColumns), [headers, fixedColumns])
  const hidden = columns.filter((c) => view.hidden.includes(c.label))
  const css = `${hidden
    .map((c) => `[data-table-view="${scope}"] ~ table > * > tr > :nth-child(${c.position}):not([colspan])`)
    .join(',')}{display:none}`

  return (
    <>
      <div ref={marker} hidden data-table-view={scope} data-dense={view.dense} />
      {hidden.length > 0 && <style key={css}>{css}</style>}
      {columns.length > 0 && <TableViewMenu columns={columns} view={view} />}
    </>
  )
}
