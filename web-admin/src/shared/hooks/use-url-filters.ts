import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearch } from '@tanstack/react-router'
import type { TableSort } from '@/shared/lib/table-sort'
import { nextSearch, searchPage, searchText } from '@/shared/lib/url-filters'

const TYPING_DELAY = 400

/**
 * Búsqueda, filtros y página de una lista, con la URL como única fuente: se conservan al
 * recargar, se comparten copiando la dirección y «Atrás» deshace el último filtro.
 *
 * - `defaults` debe ser una constante del módulo: un filtro con su valor por defecto no
 *   aparece en la dirección.
 * - `sticky`: claves que «Limpiar todo» no toca (p. ej. la pestaña).
 * - `text` es lo que se escribe; `q`, la búsqueda ya aplicada (espera a que se deje de
 *   escribir y no agrega un paso a «Atrás» por cada letra).
 * - `sort`: orden de la tabla (`SortTh`); «Limpiar todo» no lo toca.
 */
export function useUrlFilters<K extends string>(defaults: Record<K, string>, sticky: readonly NoInfer<K>[] = []) {
  const search = useSearch({ strict: false }) as Record<string, unknown>
  const navigate = useNavigate()

  const go = useCallback(
    (update: (prev: Record<string, unknown>) => Record<string, unknown>, replace = false) =>
      void navigate({ to: '.', search: update, replace, resetScroll: false } as never),
    [navigate],
  )

  const values = useMemo(() => {
    const out = {} as Record<K, string>
    for (const key of Object.keys(defaults) as K[]) out[key] = searchText(search[key]) ?? defaults[key]
    return out
  }, [search, defaults])
  const q = searchText(search.q)?.trim() ?? ''

  // Texto del buscador: local mientras se escribe; si la URL cambia por otra vía (Atrás,
  // un enlace), se toma de ella. `sent` distingue ese caso de lo que enviamos nosotros.
  const [text, setText] = useState(q)
  const [seen, setSeen] = useState(q)
  const [sent, setSent] = useState<string | null>(null)
  if (q !== seen) {
    setSeen(q)
    setSent(null)
    if (q !== sent) setText(q)
  }
  useEffect(() => {
    const typed = text.trim()
    if (typed === q) return
    const timer = setTimeout(() => {
      setSent(typed)
      go((prev) => nextSearch(prev, { q: typed }, defaults), true)
    }, TYPING_DELAY)
    return () => clearTimeout(timer)
  }, [text, q, go, defaults])

  const set = useCallback(
    (patch: Partial<Record<K, string>>) => go((prev) => nextSearch(prev, patch as Record<string, string>, defaults)),
    [go, defaults],
  )
  const clearText = () => {
    setText('')
    go((prev) => nextSearch(prev, { q: '' }, defaults))
  }
  const clear = () => {
    setText('')
    const reset: Record<string, string> = { q: '' }
    for (const key of Object.keys(defaults) as K[]) if (!sticky.includes(key)) reset[key] = ''
    go((prev) => nextSearch(prev, reset, defaults))
  }
  const setPage = (page: number) =>
    go((prev) => {
      const next = { ...prev }
      if (page > 1) next.page = page
      else delete next.page
      return next
    })

  const sortValue = searchText(search.sort) ?? ''
  const sort = useMemo<TableSort>(
    () => ({ value: sortValue, set: (value) => go((prev) => nextSearch(prev, { sort: value }, defaults)) }),
    [sortValue, go, defaults],
  )

  const isFiltered =
    text.trim() !== '' ||
    (Object.keys(defaults) as K[]).some((key) => !sticky.includes(key) && values[key] !== defaults[key])

  return { text, setText, clearText, q, values, set, clear, isFiltered, page: searchPage(search.page), setPage, sort }
}
