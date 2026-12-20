/** Cuentas que no reciben tareas: el administrador ya puede todo y el estudiante no entra al panel. */
export const canReceiveTasks = (role?: string) => role !== 'SUPER_ADMIN' && role !== 'ESTUDIANTE'

const inBolivia = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('es-BO', { timeZone: 'America/La_Paz', ...options })
const DAY = inBolivia({ day: 'numeric', month: 'short', year: 'numeric' })
const LONG_DAY = inBolivia({ weekday: 'long', day: 'numeric', month: 'long' })

export const startLabel = (iso: string) => DAY.format(new Date(iso))
/** Último día con la tarea (vence a la medianoche siguiente). */
export const lastDayLabel = (expiresAt: string, long = false) =>
  (long ? LONG_DAY : DAY).format(new Date(new Date(expiresAt).getTime() - 1))

/** Hoy en Bolivia, «AAAA-MM-DD». */
export const todayYmd = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/La_Paz' }).format(new Date())

export const addDays = (ymd: string, days: number) => {
  const d = new Date(`${ymd}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}
