/** «lun, 15 mar, 18:00», en hora de Bolivia. */
export const formatMoment = (iso: string) =>
  new Date(iso).toLocaleString('es-BO', {
    timeZone: 'America/La_Paz', weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  })
