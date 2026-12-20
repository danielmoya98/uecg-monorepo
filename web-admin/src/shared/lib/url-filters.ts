/** Filtros de una lista guardados en la dirección de la página (DECISIONES_UX §15.3). */

/** Texto de un parámetro: el router convierte «123» en número; vacío cuenta como ausente. */
export const searchText = (v: unknown): string | undefined =>
  typeof v === 'string' && v.trim() ? v : typeof v === 'number' || typeof v === 'boolean' ? String(v) : undefined

/** Página pedida: un entero desde 1 (cualquier otra cosa, la primera). */
export const searchPage = (v: unknown): number => Math.max(1, Math.trunc(Number(v)) || 1)

/**
 * Siguiente búsqueda de la URL: lo que vuelve a su valor por defecto se quita de la
 * dirección, y cambiar un filtro regresa a la primera página.
 */
export function nextSearch(
  prev: Record<string, unknown>,
  patch: Record<string, string | undefined>,
  defaults: Record<string, string>,
): Record<string, unknown> {
  const next: Record<string, unknown> = { ...prev }
  for (const [key, value] of Object.entries(patch)) {
    if (!value || value === (defaults[key] ?? '')) delete next[key]
    else next[key] = value
  }
  delete next.page
  return next
}

/** `validateSearch` de una lista: deja pasar solo su búsqueda, su orden, su página y sus filtros. */
export const listSearch =
  <K extends string = never>(...keys: K[]) =>
  (raw: Record<string, unknown>): Partial<Record<K | 'q' | 'sort', string>> & { page?: number } => {
    const out: Record<string, unknown> = {}
    for (const key of ['q', 'sort', ...keys]) if (searchText(raw[key])) out[key] = searchText(raw[key])
    if (searchPage(raw.page) > 1) out.page = searchPage(raw.page)
    return out as Partial<Record<K | 'q' | 'sort', string>> & { page?: number }
  }
