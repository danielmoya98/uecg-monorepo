/** Normaliza para comparar sin tildes ni mayúsculas («Gestión» ≈ «gestion»). */
export const fold = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()

/** ¿El texto parece un carnet de identidad? (7–10 dígitos, con extensión o complemento opcional). */
export const looksLikeCi = (q: string) => /^\d{5,10}(\s*-?\s*[0-9A-Z]{1,3})?(\s*(LP|CB|SC|OR|PT|TJ|CH|BE|PD))?$/i.test(q.trim())

/** Rangos [inicio, fin) donde aparece `query` en `text`, ignorando tildes y mayúsculas. */
export function matchRanges(text: string, query: string): Array<[number, number]> {
  const q = fold(query.trim())
  if (!q) return []
  const t = fold(text)
  const out: Array<[number, number]> = []
  // Cada palabra de la búsqueda se resalta por separado («perez ana» resalta ambas).
  for (const word of q.split(/\s+/).filter(Boolean)) {
    let from = 0
    while (from <= t.length) {
      const i = t.indexOf(word, from)
      if (i < 0) break
      out.push([i, i + word.length])
      from = i + word.length
    }
  }
  out.sort((a, b) => a[0] - b[0])
  // Une solapados
  return out.reduce<Array<[number, number]>>((acc, r) => {
    const last = acc[acc.length - 1]
    if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1])
    else acc.push([...r])
    return acc
  }, [])
}
