import type { ClassPeriod } from '../types/class-periods.types'

const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}
const toHHMM = (min: number) => {
  const wrapped = ((min % 1440) + 1440) % 1440
  return `${String(Math.floor(wrapped / 60)).padStart(2, '0')}:${String(wrapped % 60).padStart(2, '0')}`
}

/** Bloque siguiente a `p`: misma duración y tipo, empieza cuando `p` termina. */
export function nextBlockFrom(p: Pick<ClassPeriod, 'name' | 'startTime' | 'endTime' | 'isBreak'>) {
  const length = toMin(p.endTime) - toMin(p.startTime)
  return {
    name: `${p.name} (copia)`,
    startTime: p.endTime,
    endTime: toHHMM(toMin(p.endTime) + length),
    isBreak: p.isBreak,
  }
}
