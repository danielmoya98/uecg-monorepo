/** Límites de un día (YYYY-MM-DD) en hora de Bolivia (UTC-4), para filtrar por fecha. */
export const dayStart = (day: string) => `${day}T00:00:00-04:00`
export const dayEnd = (day: string) => `${day}T23:59:59-04:00`

/** «18/12/2026», sin pasar por UTC. */
export const dayLabel = (day: string) => day.slice(0, 10).split('-').reverse().join('/')
