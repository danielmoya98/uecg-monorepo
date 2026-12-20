import { useMemo, useState } from 'react'
import type { TableSort } from '../lib/table-sort'

/** Orden de una tabla que no guarda sus filtros en la URL. */
export function useTableSort(): TableSort {
  const [value, set] = useState('')
  return useMemo(() => ({ value, set }), [value])
}
