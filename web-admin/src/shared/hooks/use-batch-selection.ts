import { useCallback, useMemo, useState } from 'react'

type Id = string | number

export interface BatchSelectionOptions<T> {
  /** Filas que no se pueden elegir (p. ej. la sesión propia). */
  isSelectable?: (item: T) => boolean
}

/**
 * Selección de filas para acciones en lote. Guarda la fila completa, no solo el id: así lo
 * elegido en la página 1 sigue ahí (con su nombre) al pasar a la página 2 o al filtrar.
 * Si la fila está a la vista, se usa su versión más reciente.
 */
export function useBatchSelection<T extends { id: Id }>(items: T[] = [], { isSelectable }: BatchSelectionOptions<T> = {}) {
  const [picked, setPicked] = useState<ReadonlyMap<Id, T>>(new Map())

  const selectable = useMemo(() => (isSelectable ? items.filter(isSelectable) : items), [items, isSelectable])

  const selectedItems = useMemo(() => {
    const fresh = new Map(items.map((i) => [i.id, i]))
    return [...picked.values()].map((item) => fresh.get(item.id) ?? item)
  }, [items, picked])

  const visibleSelected = selectable.filter((i) => picked.has(i.id)).length
  const isAllSelected = selectable.length > 0 && visibleSelected === selectable.length
  const isIndeterminate = visibleSelected > 0 && !isAllSelected

  const toggleSelect = useCallback(
    (id: Id) => {
      const item = selectable.find((i) => i.id === id)
      setPicked((prev) => {
        const next = new Map(prev)
        if (next.has(id)) next.delete(id)
        else if (item) next.set(id, item)
        return next
      })
    },
    [selectable],
  )

  /** Marca o desmarca lo que está a la vista, sin tocar lo elegido en otras páginas. */
  const toggleSelectAll = useCallback(() => {
    setPicked((prev) => {
      const next = new Map(prev)
      for (const item of selectable) {
        if (isAllSelected) next.delete(item.id)
        else next.set(item.id, item)
      }
      return next
    })
  }, [selectable, isAllSelected])

  const clearSelection = useCallback(() => setPicked(new Map()), [])

  /** Quita de la selección lo que ya se procesó; lo que falló queda elegido para reintentar. */
  const deselect = useCallback((ids: Id[]) => {
    setPicked((prev) => {
      const next = new Map(prev)
      ids.forEach((id) => next.delete(id))
      return next
    })
  }, [])

  const isSelected = useCallback((id: Id) => picked.has(id), [picked])

  return {
    selectedItems,
    selectedIds: [...picked.keys()],
    selectedCount: picked.size,
    /** Elegidos que no se ven ahora (otra página o fuera del filtro). */
    hiddenCount: picked.size - items.filter((i) => picked.has(i.id)).length,
    hasSelection: picked.size > 0,
    isSelected,
    isAllSelected,
    isIndeterminate,
    toggleSelect,
    toggleSelectAll,
    clearSelection,
    deselect,
  }
}

/** Bloquea la barra mientras corre un lote: `const [busy, during] = useBatchBusy()`. */
export function useBatchBusy() {
  const [busy, setBusy] = useState(false)
  const during = useCallback(async (work: () => Promise<unknown>) => {
    setBusy(true)
    try {
      await work()
    } finally {
      setBusy(false)
    }
  }, [])
  return [busy, during] as const
}

export type BatchSelection<T extends { id: Id }> = ReturnType<typeof useBatchSelection<T>>
