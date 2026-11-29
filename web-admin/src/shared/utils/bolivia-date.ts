/** Fecha de hoy (AAAA-MM-DD) en Bolivia (America/La_Paz), no en UTC. */
export function boliviaToday(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/La_Paz',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now)
}
