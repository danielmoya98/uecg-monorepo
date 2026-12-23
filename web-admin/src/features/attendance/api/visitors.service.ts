import { api } from '@/shared/api/client'

export interface Visitor {
  id: string
  fullName: string
  ci: string | null
  visiting: string
  reason: string | null
  enteredAt: string
  exitedAt: string | null
  registeredBy: string | null
  exitBy: string | null
  /** NO_EXIT: de un día anterior, sin salida marcada. */
  status: 'INSIDE' | 'LEFT' | 'NO_EXIT'
}
export interface VisitorsDay {
  date: string
  total: number
  inside: number
  items: Visitor[]
}
export type NewVisitor = Pick<Visitor, 'fullName' | 'visiting'> & { ci?: string; reason?: string }

export const VisitorsService = {
  list: async (date: string): Promise<VisitorsDay> => (await api.get('/visitors', { params: { date } })).data.data,
  create: async (payload: NewVisitor): Promise<void> => {
    await api.post('/visitors', payload)
  },
  exit: async (id: string): Promise<void> => {
    await api.patch(`/visitors/${id}/exit`)
  },
}
