// Las fechas se guardan como medianoche UTC: se leen del texto para no correr el día.
const fmtDate = (iso: string) => iso.slice(0, 10).split('-').reverse().join('/')

/** «20/05/2026» o «20/05/2026 al 22/05/2026». */
export function justificationRange({ startDate, endDate }: { startDate: string; endDate: string }) {
  const [start, end] = [fmtDate(startDate), fmtDate(endDate)]
  return start === end ? start : `${start} al ${end}`
}
