export interface GapNote {
  text: string
  ok: boolean
}

const PASSING = 51
/**
 * Suma mínima de los tres trimestres: el promedio anual se redondea, así que
 * 152 / 3 = 50,67 ya es 51 (misma regla que el cierre de gestión de la API).
 */
const YEAR_SUM = 152
const YEAR_OK: GapNote = { text: 'Año aprobado', ok: true }
/** Ya llega a 51 aunque falte la nota de un trimestre. */
const YEAR_SAFE: GapNote = { text: 'Año asegurado', ok: true }
const missing = (n: number) => (n === 1 ? 'falta 1' : `faltan ${n}`)

/**
 * Cuánto le falta al estudiante para aprobar el trimestre y el año. `final` es la nota
 * definitiva de este trimestre (con reforzamiento), o `null` si no tiene ninguna.
 * Con dos trimestres sin nota todavía no se puede decir nada útil del año.
 */
export function passingGap(
  final: number | null,
  others: { order: number; finalScore: number | null }[] = [],
): { trimester: GapNote | null; year: GapNote | null } {
  const trimester =
    final === null
      ? null
      : final >= PASSING
        ? { text: 'Aprobado', ok: true }
        : { text: missing(PASSING - final).replace('f', 'F'), ok: false }
  return { trimester, year: others.length === 2 ? yearGap(final, others) : null }
}

function yearGap(final: number | null, others: { order: number; finalScore: number | null }[]): GapNote | null {
  const pending = others.filter((t) => t.finalScore === null)
  const rest = YEAR_SUM - others.reduce((sum, t) => sum + (t.finalScore ?? 0), 0)
  const fail = (text: string): GapNote => ({ text, ok: false })

  if (pending.length === 0) {
    if (rest > 100) return fail('Año: ya no alcanza')
    if (rest - (final ?? 0) <= 0) return final === null ? YEAR_SAFE : YEAR_OK
    return fail(final === null ? `Año: necesita ${rest}` : `Año: ${missing(rest - final)}`)
  }
  if (pending.length > 1 || final === null) return null
  const next = rest - final
  if (next <= 0) return YEAR_SAFE
  return next > 100 ? fail('Año: así no alcanza') : { text: `${pending[0].order}.º trim.: necesita ${next}`, ok: next <= PASSING }
}
