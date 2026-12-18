import { X } from 'lucide-react'

export interface FilterChip {
  key: string
  /** Qué se filtra: «Curso». */
  label: string
  /** Valor legible: «1.° "A" Primaria». */
  value: string
  onRemove: () => void
}

export interface FilterChipsProps {
  /** Admite valores vacíos para escribir `activo && { … }`. */
  chips: ReadonlyArray<FilterChip | false | '' | null | undefined>
  onClearAll: () => void
  /** Cuántos registros cumplen los filtros. */
  total?: number
  /** Singular y plural: `['estudiante', 'estudiantes']`. */
  entity?: readonly [string, string]
  /** Mientras llega el resultado nuevo, no se muestra el número anterior. */
  isFetching?: boolean
}

/**
 * Filtros activos de una lista (DECISIONES_UX §15.3): una etiqueta por filtro con su ✕,
 * «Limpiar todo» y cuántos resultados quedan. Sin filtros no ocupa lugar.
 */
export function FilterChips({ chips, onClearAll, total, entity = ['resultado', 'resultados'], isFetching }: FilterChipsProps) {
  const active = chips.filter((c): c is FilterChip => Boolean(c))
  if (!active.length) return null
  return (
    <div role="group" aria-label="Filtros activos" className="flex flex-wrap items-center gap-2">
      {total !== undefined && (
        <span role="status" className="mr-1 text-caption font-bold tabular-nums text-uecg-text">
          {isFetching ? 'Buscando…' : `${total.toLocaleString('es-BO')} ${total === 1 ? entity[0] : entity[1]}`}
        </span>
      )}
      {active.map((c) => (
        <span
          key={c.key}
          className="inline-flex max-w-full items-center border border-uecg-blue/40 bg-uecg-card pl-2.5 text-caption text-uecg-text"
        >
          <span className="truncate">
            <span className="text-uecg-gray">{c.label}: </span>
            <span className="font-bold">{c.value}</span>
          </span>
          <button
            type="button"
            onClick={c.onRemove}
            aria-label={`Quitar filtro ${c.label}: ${c.value}`}
            className="ml-1 flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center text-uecg-gray transition-colors hover:bg-uecg-surface hover:text-uecg-danger focus-visible:outline-2 focus-visible:outline-uecg-blue"
          >
            <X className="h-3.5 w-3.5" aria-hidden />
          </button>
        </span>
      ))}
      <button
        type="button"
        onClick={onClearAll}
        className="cursor-pointer px-2 py-1.5 text-caption font-bold text-uecg-blue underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-uecg-blue"
      >
        Limpiar todo
      </button>
    </div>
  )
}

export default FilterChips
