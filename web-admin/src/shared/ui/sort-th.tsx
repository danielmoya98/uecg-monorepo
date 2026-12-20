import type { ReactNode } from 'react'
import { ArrowDown, ArrowUp, ChevronsUpDown } from 'lucide-react'
import { cn } from '@/shared/utils/cn'
import { nextSort, sortDirection, type TableSort } from '@/shared/lib/table-sort'
import { SwissFormSelect } from './swiss-form-select'

interface SortThProps {
  /** Sin él, es un encabezado común. */
  sort?: TableSort
  /** Nombre de la columna para ordenar. */
  column: string
  className?: string
  children: ReactNode
}

/**
 * Encabezado que ordena la tabla: ascendente → descendente → orden habitual. Solo la
 * flecha de la columna que ordena se ve marcada; `aria-sort` lo dice al lector de pantalla.
 */
export function SortTh({ sort, column, className, children }: SortThProps) {
  if (!sort) {
    return (
      <th scope="col" className={className}>
        {children}
      </th>
    )
  }
  const dir = sortDirection(sort.value, column)
  const Icon = dir === 'asc' ? ArrowUp : dir === 'desc' ? ArrowDown : ChevronsUpDown
  return (
    <th scope="col" aria-sort={dir ? `${dir}ending` : 'none'} className={className}>
      <button
        type="button"
        onClick={() => sort.set(nextSort(sort.value, column))}
        className={cn(
          'group/sort inline-flex items-center gap-1.5 [font:inherit] [letter-spacing:inherit] [text-align:inherit] [text-transform:inherit] transition-colors cursor-pointer hover:text-uecg-blue',
          dir && 'text-uecg-blue',
        )}
      >
        {children}
        <Icon
          aria-hidden="true"
          className={cn('h-3 w-3 shrink-0', !dir && 'opacity-40 group-hover/sort:opacity-100')}
        />
      </button>
    </th>
  )
}

/**
 * «Ordenar por» para celular: allí la tabla se muestra como tarjetas y no hay encabezados
 * que tocar. Lo agrega `SwissTableContainer` con `sort` y `sortColumns`.
 */
export function SortMenu({ sort, columns }: { sort: TableSort; columns: Record<string, string> }) {
  return (
    <div className="border-b border-uecg-line p-3 md:hidden">
      <SwissFormSelect
        aria-label="Ordenar por"
        searchable={false}
        value={sort.value}
        onChange={(e) => sort.set(e.target.value)}
        options={[
          { value: '', label: 'Orden habitual' },
          ...Object.entries(columns).flatMap(([id, label]) => [
            { value: id, label: `${label} ↑` },
            { value: `-${id}`, label: `${label} ↓` },
          ]),
        ]}
      />
    </div>
  )
}
