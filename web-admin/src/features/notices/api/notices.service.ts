import { api } from '@/shared/api/client'
import type {
  AudienceOptions,
  AudiencePreview,
  NoticeAudience,
  NoticeHistory,
  NoticePayload,
  NoticeRecord,
} from '../types/notices.types'

const unwrap = <T,>(body: unknown): T => {
  const b = body as { data?: T; success?: boolean }
  return (b && b.success !== undefined && b.data !== undefined ? b.data : body) as T
}

// El interceptor de la API envuelve en {success,data,meta}; el historial ya trae su propio {data,meta}.
const unwrapHistory = (body: unknown): NoticeHistory => {
  const outer = body as { data?: unknown; meta?: unknown; success?: boolean }
  const inner = outer?.success !== undefined ? (outer.data as { data?: unknown; meta?: unknown }) : outer
  return {
    data: ((inner?.data as NoticeRecord[]) ?? []),
    meta: (inner?.meta as NoticeHistory['meta']) ?? { total: 0, page: 1, limit: 20, totalPages: 1 },
  }
}

export const NoticesService = {
  getAudiences: async (): Promise<AudienceOptions> => {
    const response = await api.get('/notifications/broadcast/audiences')
    return unwrap<AudienceOptions>(response.data)
  },

  preview: async (audience: NoticeAudience): Promise<AudiencePreview> => {
    const response = await api.post('/notifications/broadcast/preview', audience)
    return unwrap<AudiencePreview>(response.data)
  },

  send: async (payload: NoticePayload): Promise<NoticeRecord> => {
    const response = await api.post('/notifications/broadcast', payload)
    return unwrap<NoticeRecord>(response.data)
  },

  history: async (page = 1): Promise<NoticeHistory> => {
    const response = await api.get('/notifications/broadcast/history', { params: { page, limit: 20 } })
    return unwrapHistory(response.data)
  },
}
