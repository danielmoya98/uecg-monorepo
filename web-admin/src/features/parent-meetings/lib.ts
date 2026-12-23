import type { FamilyAnswer } from './types/parent-meetings.types'

export const ANSWERS: Record<FamilyAnswer, { label: string; tone: 'success' | 'danger' | 'neutral' }> = {
  YES: { label: 'Asistirá', tone: 'success' },
  NO: { label: 'No podrá', tone: 'danger' },
  PENDING: { label: 'Sin responder', tone: 'neutral' },
}

/** «jueves, 4 de junio · 18:00» */
export const meetingWhen = (m: { date: string; time: string }) =>
  `${new Date(`${m.date}T00:00:00`).toLocaleDateString('es-BO', { weekday: 'long', day: 'numeric', month: 'long' })} · ${m.time}`
