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
