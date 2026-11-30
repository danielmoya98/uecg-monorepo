import { api } from '@/shared/api/client'
import type { ClosureSettings, ClosureWizardStatus } from '../types/closure-wizard.types'

const unwrap = <T,>(res: { data: { data?: T } | T }): T =>
  ((res.data as { data?: T })?.data ?? res.data) as T

export const ClosureWizardService = {
  getStatus: async (academicYearId?: string): Promise<ClosureWizardStatus> =>
    unwrap(await api.get('/annual-closure/wizard', { params: academicYearId ? { academicYearId } : {} })),

  remindTeachers: async (payload: { academicYearId?: string; teacherIds?: string[] }) =>
    unwrap<{ notified: number }>(await api.post('/annual-closure/wizard/remind-teachers', payload)),

  getSettings: async (): Promise<ClosureSettings> => unwrap(await api.get('/annual-closure/settings')),

  updateSettings: async (payload: Partial<ClosureSettings>): Promise<ClosureSettings> =>
    unwrap(await api.patch('/annual-closure/settings', payload)),
}
