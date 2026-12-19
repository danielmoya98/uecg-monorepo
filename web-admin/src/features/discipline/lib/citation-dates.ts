/** Filtro por fecha de la cita (la imprime Regencia cada mañana). */
export const WHEN_OPTIONS = [
  { id: 'ALL', label: 'Todas las fechas' },
  { id: 'TODAY', label: 'Citas de hoy' },
  { id: 'WEEK', label: 'Próximos 7 días' },
];

const dayKey = (d: Date) => d.toLocaleDateString('en-CA');

/** ¿La cita cae en el periodo? Se compara por día local, sin importar la hora. */
export function matchesWhen(iso: string, when: string, now = new Date()): boolean {
  if (when !== 'TODAY' && when !== 'WEEK') return true;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return false;
  const last = new Date(now);
  if (when === 'WEEK') last.setDate(last.getDate() + 6);
  const day = dayKey(date);
  return day >= dayKey(now) && day <= dayKey(last);
}
