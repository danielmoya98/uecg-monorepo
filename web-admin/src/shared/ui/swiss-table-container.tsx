import React from 'react'

export interface SwissTableContainerProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode
  isFetching?: boolean
  isPending?: boolean
  maxHeight?: string
  /** Tabla corta con su propio marco: sin el espacio inferior de las listas. */
  compact?: boolean
  /** Dentro de una tarjeta que ya tiene borde: sin marco, fondo ni espacio inferior. */
  flush?: boolean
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
      {children}
    </div>
  )
}
export default SwissTableContainer
