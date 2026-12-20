/**
 * Semanas y meses sobre fechas 'YYYY-MM-DD'. Se calcula en UTC para que ninguna fecha
 * se corra un día en Bolivia (UTC-4).
 */
const utc = (iso: string) => new Date(`${iso.slice(0, 10)}T00:00:00Z`)
const toIso = (d: Date) => d.toISOString().slice(0, 10)

/** Hoy según el reloj de la computadora. */
export function todayIso(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function addDays(iso: string, days: number): string {
  const d = utc(iso)
  d.setUTCDate(d.getUTCDate() + days)
  return toIso(d)
}

/** Lunes de la semana que contiene la fecha. */
export const mondayOf = (iso: string) => addDays(iso, -((utc(iso).getUTCDay() + 6) % 7))

/** 'YYYY-MM' → último día del mes. */
export function monthEnd(month: string): string {
  const [y, m] = month.split('-').map(Number)
  return toIso(new Date(Date.UTC(y, m, 0)))
}

/** Meses 'YYYY-MM' entre dos fechas, ambos incluidos. */
export function monthsBetween(from: string, to: string): string[] {
  const out: string[] = []
  for (let m = from.slice(0, 7); m <= to.slice(0, 7); m = addDays(monthEnd(m), 1).slice(0, 7)) out.push(m)
  return out
}

export const clampDay = (iso: string, min?: string, max?: string) =>
  min && iso < min ? min : max && iso > max ? max : iso

/** Días corridos del período, contando los dos extremos. */
export const spanDays = (from: string, to: string) => Math.round((+utc(to) - +utc(from)) / 86_400_000) + 1

/** Días de lunes a viernes del período, contando los dos extremos. */
export function schoolDays(from: string, to: string): number {
  let count = 0
  for (let i = 0, n = spanDays(from, to); i < n; i++) {
    const dow = utc(addDays(from, i)).getUTCDay()
    if (dow !== 0 && dow !== 6) count++
  }
  return count
}

const fmt = (iso: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('es-BO', { ...options, timeZone: 'UTC' }).format(utc(iso))

export const monthName = (month: string, style: 'long' | 'short' = 'long') =>
  fmt(`${month}-01`, { month: style }).replace('.', '').replace(/^\p{L}/u, (c) => c.toUpperCase())

/** «lunes 14 al viernes 18 de diciembre de 2026»; solo repite el mes o el año si cambian. */
export function describePeriod(from: string, to: string): string {
  const day = (iso: string) => `${fmt(iso, { weekday: 'long' })} ${+iso.slice(8, 10)}`
  const month = (iso: string) => ` de ${fmt(iso, { month: 'long' })}`
  const year = (iso: string) => ` de ${iso.slice(0, 4)}`
  if (from === to) return day(from) + month(from) + year(from)
  const start = day(from) + (from.slice(0, 7) === to.slice(0, 7) ? '' : month(from)) + (from.slice(0, 4) === to.slice(0, 4) ? '' : year(from))
  return `${start} al ${day(to)}${month(to)}${year(to)}`
}
