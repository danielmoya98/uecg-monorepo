import { cn } from '@/shared/utils/cn'

interface SkeletonProps {
  className?: string
  /** `inverse` para bloques sobre paneles oscuros de marca (cabeceras bg-uecg-dark). */
  tone?: 'default' | 'inverse'
}

/** Bloque de carga con brillo que recorre el bloque (con «reducir movimiento» queda estático). */
export function Skeleton({ className, tone = 'default' }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={cn('uecg-skeleton', tone === 'inverse' && 'uecg-skeleton-inverse', className)}
    />
  )
}

/** Varias líneas de texto en carga; la última más corta, como un párrafo real. */
export function SkeletonText({ lines = 3, className }: { lines?: number; className?: string }) {
  return (
    <div className={cn('flex flex-col gap-2', className)} role="status" aria-label="Cargando">
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton key={i} className={cn('h-3', i === lines - 1 ? 'w-2/3' : 'w-full')} />
      ))}
    </div>
  )
}

/** Filas de tabla en carga. */
export function SkeletonRows({ rows = 5, cols = 4 }: { rows?: number; cols?: number }) {
  return (
    <div className="divide-y divide-uecg-line" role="status" aria-label="Cargando filas">
      {Array.from({ length: rows }).map((_, r) => (
        <div key={r} className="flex items-center gap-4 px-4 py-3">
          {Array.from({ length: cols }).map((__, c) => (
            <Skeleton key={c} className={cn('h-3', c === 0 ? 'w-24' : 'flex-1')} />
          ))}
        </div>
      ))}
    </div>
  )
}

/*
 * Regla (DECISIONES_UX §12, «Esqueletos de carga»): esqueleto con la forma del contenido
 * en la PRIMERA carga; spinner solo dentro de botones y en recargas parciales. El CSS de
 * `.uecg-skeleton` lo deja invisible 300 ms, así una carga rápida no parpadea.
 */

/** Anchos que se repiten para que las filas no parezcan una cuadrícula perfecta. */
const ROW_WIDTHS = ['w-3/4', 'w-1/2', 'w-2/3', 'w-5/6', 'w-3/5']

/** Lista en carga (temporadas, feriados, solicitudes, nómina): tarjetas con título, detalle y etiqueta. */
export function SkeletonList({
  rows = 4,
  avatar = false,
  badge = true,
  className,
  label = 'Cargando',
}: {
  rows?: number
  /** Cuadro a la izquierda (iniciales, ícono). */
  avatar?: boolean
  /** Etiqueta o botón a la derecha. */
  badge?: boolean
  className?: string
  label?: string
}) {
  return (
    <div className={cn('flex flex-col gap-2', className)} role="status" aria-label={label}>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 border border-uecg-line bg-uecg-card p-3">
          {avatar && <Skeleton className="h-9 w-9 shrink-0" />}
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <Skeleton className={cn('h-3', ROW_WIDTHS[i % ROW_WIDTHS.length])} />
            <Skeleton className="h-2.5 w-1/3" />
          </div>
          {badge && <Skeleton className="h-6 w-16 shrink-0" />}
        </div>
      ))}
    </div>
  )
}

/**
 * Filas de una tabla real en carga: van dentro de su `<tbody>`, así el encabezado
 * de columnas ya se ve y el esqueleto respeta el ancho de cada una.
 */
export function SkeletonTableRows({ rows = 6, columns }: { rows?: number; columns: number }) {
  return (
    <>
      {Array.from({ length: rows }).map((_, r) => (
        <tr key={r} className="border-b border-uecg-line" aria-hidden={r > 0 || undefined}>
          {Array.from({ length: columns }).map((__, c) => (
            <td key={c} className="px-3 py-3.5">
              {r === 0 && c === 0 && <span className="sr-only" role="status">Cargando…</span>}
              <Skeleton className={cn('h-3', c === 0 ? 'w-4/5' : ROW_WIDTHS[(r + c) % ROW_WIDTHS.length])} />
            </td>
          ))}
        </tr>
      ))}
    </>
  )
}

/** Grilla en carga (notas, Pre-SIE): columna de nombres y celdas de nota. */
export function SkeletonGrid({
  rows = 8,
  cols = 7,
  className,
  label = 'Cargando la grilla',
}: {
  rows?: number
  cols?: number
  className?: string
  label?: string
}) {
  return (
    <div className={cn('flex flex-col border border-uecg-line', className)} role="status" aria-label={label}>
      <div className="flex items-center gap-2 bg-uecg-dark px-3 py-3">
        <Skeleton tone="inverse" className="h-3 w-40 shrink-0" />
        {Array.from({ length: cols }).map((_, c) => (
          <Skeleton key={c} tone="inverse" className="h-3 flex-1" />
        ))}
      </div>
      {Array.from({ length: rows }).map((_, r) => (
        <div key={r} className="flex items-center gap-2 border-t border-uecg-line px-3 py-2.5">
          <Skeleton className={cn('h-3 w-40 shrink-0', r % 2 ? 'max-w-[8rem]' : '')} />
          {Array.from({ length: cols }).map((__, c) => (
            <Skeleton key={c} className="h-6 flex-1" />
          ))}
        </div>
      ))}
    </div>
  )
}

/** Ficha de detalle en carga (kárdex, boletín anual): cabecera con avatar y secciones. */
export function SkeletonDetail({ sections = 2, label = 'Cargando' }: { sections?: number; label?: string }) {
  return (
    <div className="flex flex-col gap-5" role="status" aria-label={label}>
      <div className="flex items-center gap-4 border border-uecg-line bg-uecg-card p-4">
        <Skeleton className="h-14 w-14 shrink-0" />
        <div className="flex flex-1 flex-col gap-2">
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-3 w-1/3" />
        </div>
      </div>
      {Array.from({ length: sections }).map((_, i) => (
        <div key={i} className="flex flex-col gap-3 border border-uecg-line bg-uecg-card p-4">
          <Skeleton className="h-3 w-32" />
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-5/6" />
          <Skeleton className="h-3 w-2/3" />
        </div>
      ))}
    </div>
  )
}
