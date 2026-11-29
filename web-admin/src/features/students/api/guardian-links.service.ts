import { api } from '@/shared/api/client'

export interface GuardianLink {
  guardianId: string
  relationship: 'PADRE' | 'MADRE' | 'TUTOR'
  canPickUp: boolean
  pickupNotes: string | null
  guardian: { id: string; fullName: string; phone: string | null; hasAppAccount: boolean }
}

export interface GuardianSearchResult {
  id: string
  fullName: string
  phone: string | null
  hasAppAccount: boolean
}

const unwrap = <T,>(body: unknown): T => {
  const b = body as { data?: T; success?: boolean }
  return (b && b.success !== undefined && b.data !== undefined ? b.data : body) as T
}

export const GuardianLinksService = {
  list: async (studentId: string) =>
    unwrap<GuardianLink[]>((await api.get(`/guardian-links/student/${studentId}`)).data),
  search: async (q: string) =>
    unwrap<GuardianSearchResult[]>((await api.get('/guardian-links/search', { params: { q } })).data),
  create: async (studentId: string, body: { guardianId: string; relationship: string; canPickUp: boolean; pickupNotes?: string }) =>
    unwrap((await api.post(`/guardian-links/student/${studentId}`, body)).data),
  update: async (studentId: string, guardianId: string, body: { relationship?: string; canPickUp?: boolean; pickupNotes?: string }) =>
    unwrap((await api.patch(`/guardian-links/student/${studentId}/guardian/${guardianId}`, body)).data),
  remove: async (studentId: string, guardianId: string) =>
    unwrap((await api.delete(`/guardian-links/student/${studentId}/guardian/${guardianId}`)).data),
}
