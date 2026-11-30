import { api } from '@/shared/api/client'
import type {
  ClosureSettings,
  ClosureWizardStatus,
  ContinuityList,
  ContinuityStatus,
  Projection,
  RolloverPreview,
} from '../types/closure-wizard.types'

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

  getContinuity: async (): Promise<ContinuityList> => unwrap(await api.get('/annual-closure/wizard/continuity')),

  setContinuity: async (items: { enrollmentId: string; continuity: ContinuityStatus; reason?: string }[]): Promise<ContinuityList> =>
    unwrap(await api.patch('/annual-closure/wizard/continuity', { items })),

  confirmContinuity: async (): Promise<ContinuityList> => unwrap(await api.post('/annual-closure/wizard/continuity/confirm', {})),

  getProjection: async (): Promise<Projection> => unwrap(await api.get('/annual-closure/wizard/projection')),

  applyProjection: async (courses: { level: string; grade: string; shift: string; sections: number }[]) =>
    unwrap<{ created: number; message: string }>(await api.post('/annual-closure/wizard/projection/apply', { courses })),

  previewRollover: async (): Promise<RolloverPreview> => unwrap(await api.get('/annual-closure/wizard/rollover')),

  executeRollover: async () => unwrap<{ moved: number; message: string }>(await api.post('/annual-closure/wizard/rollover', {})),

  undoRollover: async () => unwrap<{ removed: number; message: string }>(await api.post('/annual-closure/wizard/rollover/undo', {})),

  activateNextYear: async () =>
    unwrap<{ message: string }>(await api.post('/annual-closure/wizard/activate', {})),
}
