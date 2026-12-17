/** Normaliza para comparar sin tildes ni mayúsculas («Ríos» ≈ «rios»). */
const fold = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()

/**
 * ¿El texto contiene todas las palabras buscadas, en cualquier orden?
 * «Mamani Arias» y «Valentina Mamani» encuentran a «Mamani Arias Valentina».
 * Sin texto de búsqueda, todo coincide.
 */
export function matchesWords(haystack: string, query: string): boolean {
  const words = fold(query).split(/\s+/).filter(Boolean)
  if (!words.length) return true
  const text = fold(haystack)
  return words.every((w) => text.includes(w))
}
