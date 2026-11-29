import { api } from '@/shared/api/client'
import type {
  CalendarSeason,
  CalendarSeasonPayload,
  SchoolDaysSummary,
  SeasonChange,
  SeasonDefaultPeriod,
  SeasonNotice,
  SeasonRef,
  ShiftValue,
} from '../types/academic-years.types'

const unwrap = <T,>(body: unknown): T => {
  const b = body as { data?: T }
  return (b?.data !== undefined ? b.data : body) as T
}

export const CalendarSeasonsService = {
  list: async (academicYearId: string): Promise<CalendarSeason[]> => {
    const r = await api.get('/calendar-seasons', { params: { academicYearId } })
    const data = unwrap<CalendarSeason[]>(r.data)
    return Array.isArray(data) ? data : []
  },
  history: async (academicYearId: string): Promise<SeasonChange[]> => {
    const r = await api.get('/calendar-seasons/history', { params: { academicYearId } })
    const data = unwrap<SeasonChange[]>(r.data)
    return Array.isArray(data) ? data : []
  },
  summary: async (academicYearId: string): Promise<SchoolDaysSummary> => {
    const r = await api.get('/calendar-seasons/summary', { params: { academicYearId } })
    return unwrap<SchoolDaysSummary>(r.data)
  },
  defaults: async (shift: ShiftValue): Promise<{ source: { id: string; name: string } | null; periods: SeasonDefaultPeriod[] }> => {
    const r = await api.get('/calendar-seasons/defaults', { params: { shift } })
    return unwrap(r.data)
  },
  current: async (): Promise<{ date: string; active: SeasonRef[]; upcoming: SeasonRef[] }> => {
    const r = await api.get('/calendar-seasons/current')
    return unwrap(r.data)
  },
  create: async (payload: CalendarSeasonPayload): Promise<CalendarSeason> => {
    const r = await api.post('/calendar-seasons', payload)
    return unwrap(r.data)
  },
  update: async (id: string, payload: Partial<CalendarSeasonPayload>): Promise<CalendarSeason> => {
    const r = await api.patch(`/calendar-seasons/${id}`, payload)
    return unwrap(r.data)
  },
  remove: async (id: string, reason?: string): Promise<void> => {
    await api.delete(`/calendar-seasons/${id}`, { data: reason ? { reason } : {} })
  },
  noticeDraft: async (id: string): Promise<SeasonNotice> => {
    const r = await api.get(`/calendar-seasons/${id}/notice-draft`)
    return unwrap(r.data)
  },
  notify: async (id: string, notice: SeasonNotice): Promise<{ recipientsCount: number; pushSent: number }> => {
    const r = await api.post(`/calendar-seasons/${id}/notify`, notice)
    return unwrap(r.data)
  },
}
