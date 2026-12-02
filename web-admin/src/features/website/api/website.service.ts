import { api } from '@/shared/api/client'
import type { WebsiteAdmin, WebsiteSectionKey, WebsiteSections } from '../types/website.types'

const unwrap = <T,>(body: unknown): T => {
  const b = body as { data?: T; success?: boolean }
  return (b && b.success !== undefined && b.data !== undefined ? b.data : body) as T
}

export const WebsiteService = {
  get: async (): Promise<WebsiteAdmin> => unwrap<WebsiteAdmin>((await api.get('/website')).data),

  save: async <K extends WebsiteSectionKey>(key: K, data: WebsiteSections[K]): Promise<void> => {
    await api.put(`/website/${key}`, data)
  },

  reset: async (key: WebsiteSectionKey): Promise<void> => {
    await api.delete(`/website/${key}`)
  },
}
