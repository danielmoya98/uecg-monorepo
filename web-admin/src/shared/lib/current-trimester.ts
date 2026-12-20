import type { Trimester } from '@/features/academic-years/types/academic-years.types'

const NAMES: Record<string, string> = {
  PRIMER_TRIMESTRE: '1.er trimestre',
  SEGUNDO_TRIMESTRE: '2.º trimestre',
  TERCER_TRIMESTRE: '3.er trimestre',
}

/** Trimestre que se cursa en la fecha, según su inicio y fin; `null` en vacaciones o fuera de clases. */
export function trimesterOn(trimesters: Trimester[] | undefined, day: string): string | null {
  const t = trimesters?.find((x) => x.startDate.slice(0, 10) <= day && day <= x.endDate.slice(0, 10))
  return t ? (NAMES[t.name] ?? t.name) : null
}
