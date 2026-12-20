/** Orden de una tabla: «name» (ascendente), «-name» (descendente) o «» (el habitual). */

/** Estado del orden y cómo cambiarlo (de `useTableSort` o de `useUrlFilters().sort`). */
export interface TableSort {
  value: string
  set: (value: string) => void
}

export type SortDirection = 'asc' | 'desc'

/** Sentido en que está ordenada la columna, o `undefined` si no es la que ordena. */
export const sortDirection = (value: string, column: string): SortDirection | undefined =>
  value === column ? 'asc' : value === `-${column}` ? 'desc' : undefined

/** Siguiente orden al tocar el encabezado: ascendente → descendente → el habitual. */
export function nextSort(value: string, column: string): string {
  const dir = sortDirection(value, column)
  return dir === 'asc' ? `-${column}` : dir === 'desc' ? '' : column
}

type SortKey = string | number | null | undefined

const collator = new Intl.Collator('es', { numeric: true, sensitivity: 'base' })
const isEmpty = (k: SortKey) => k === null || k === undefined || k === ''

/**
 * Ordena en el panel una lista que ya está completa (las paginadas se ordenan en la API).
 * Los vacíos quedan al final en ambos sentidos y los empates conservan su orden.
 */
export function sortRows<T>(rows: T[], value: string, columns: Record<string, (row: T) => SortKey>): T[] {
  const desc = value.startsWith('-')
  const key = desc ? value.slice(1) : value
  if (!key || !Object.hasOwn(columns, key)) return rows
  const read = columns[key]
  return [...rows].sort((a, b) => {
    const x = read(a)
    const y = read(b)
    if (isEmpty(x) || isEmpty(y)) return Number(isEmpty(x)) - Number(isEmpty(y))
    const order = typeof x === 'number' && typeof y === 'number' ? x - y : collator.compare(String(x), String(y))
    return desc ? -order : order
  })
}
