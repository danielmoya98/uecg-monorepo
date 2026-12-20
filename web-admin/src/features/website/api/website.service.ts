import { api } from '@/shared/api/client'
import type { WebsiteAdmin, WebsiteSectionKey, WebsiteSections } from '../types/website.types'

const unwrap = <T,>(body: unknown): T => {
  const b = body as { data?: T; success?: boolean }
  return (b && b.success !== undefined && b.data !== undefined ? b.data : body) as T
}

/** Las fotos de la landing son públicas: sirven directo en un `<img>`. */
export const photoUrl = (id: string) => `${api.defaults.baseURL}/public/website/photos/${id}`

export const WebsiteService = {
  get: async (): Promise<WebsiteAdmin> => unwrap<WebsiteAdmin>((await api.get('/website')).data),

  save: async <K extends WebsiteSectionKey>(key: K, data: WebsiteSections[K]): Promise<void> => {
    await api.put(`/website/${key}`, data)
  },

  reset: async (key: WebsiteSectionKey): Promise<void> => {
    await api.delete(`/website/${key}`)
  },

  uploadPhoto: async ({ file, label }: { file: File; label: string }): Promise<void> => {
    const form = new FormData()
    form.append('label', label)
    form.append('file', file)
    await api.post('/website/photos', form, { headers: { 'Content-Type': 'multipart/form-data' } })
  },

  deletePhoto: async (id: string): Promise<void> => {
    await api.delete(`/website/photos/${id}`)
  },
}
