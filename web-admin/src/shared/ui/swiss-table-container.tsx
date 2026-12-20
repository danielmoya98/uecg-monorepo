import React from 'react'
import type { TableSort } from '@/shared/lib/table-sort'
import { SortMenu } from './sort-th'
import { SwissTableView } from './swiss-table-view'

export interface SwissTableContainerProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode
  isFetching?: boolean
  isPending?: boolean
  maxHeight?: string
  /** Tabla corta con su propio marco: sin el espacio inferior de las listas. */
  compact?: boolean
  /** Dentro de una tarjeta que ya tiene borde: sin marco, fondo ni espacio inferior. */
  flush?: boolean
  /** Con los dos, en celular aparece «Ordenar por» (los encabezados `SortTh` no se ven allí). */
  sort?: TableSort
  sortColumns?: Record<string, string>
  /** Identifica la tabla: agrega el botón «Vista» (columnas visibles y espaciado). */
  viewId?: string
  /** Encabezados que no se pueden ocultar, además del primero y las acciones. */
  fixedColumns?: string[]
  className?: string
}

/**
 * Contenedor estándar de tablas con soporte nativo para Cabeceras Fijas (Sticky Headers),
 * scrollbars oscuros de precisión y estados de carga.
 */
export function SwissTableContainer({
  children,
  isFetching = false,
  isPending = false,
  maxHeight,
  compact = false,
  flush = false,
  sort,
  sortColumns,
  viewId,
  fixedColumns,
  className = '',
  ...rest
}: SwissTableContainerProps) {
  return (
    <div
      {...rest}
      className={`swiss-cards ${
        flush ? '' : `border border-uecg-line bg-white dark:bg-uecg-card shadow-sm ${compact ? '' : 'pb-12'}`
      } overflow-auto custom-scrollbar relative transition-opacity duration-200 ${
        maxHeight ? maxHeight : ''
      } ${
        isFetching && !isPending ? 'opacity-50 pointer-events-none' : 'opacity-100'
      } ${className}`}
    >
      {viewId && <SwissTableView viewId={viewId} fixedColumns={fixedColumns} />}
      {sort && sortColumns && <SortMenu sort={sort} columns={sortColumns} />}
      {children}
    </div>
  )
}
export default SwissTableContainer
