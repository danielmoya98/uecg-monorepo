export type WebsiteSectionKey = 'contact' | 'notices' | 'activities' | 'achievements' | 'testimonials' | 'calendar' | 'photos'

export interface WebsiteContact {
  whatsapp: string
  days: string
  hours: string
}

export interface WebsiteNotice {
  date: string
  tag: string
  title: string
  text: string
  photo: string | null
}

export interface WebsiteActivity {
  /** `null` si la foto se eliminó. */
  photo: string | null
  /** Más fotos para el visor. */
  photos?: string[]
  title: string
  when: string
  text: string
}

export interface WebsiteAchievement {
  year: string
  text: string
}

export interface WebsiteTestimonial {
  quote: string
  name: string
  who: string
  avatar: string
}

export interface WebsiteCalendarDate {
  date: string
  title: string
  text: string
}

export interface WebsiteSections {
  contact: WebsiteContact
  notices: { items: WebsiteNotice[] }
  activities: { items: WebsiteActivity[] }
  achievements: { items: WebsiteAchievement[] }
  testimonials: { items: WebsiteTestimonial[] }
  calendar: { year: number; dates: WebsiteCalendarDate[] }
  /** Foto de cada lugar fijo, por id de `spots`. */
  photos: Record<string, string>
}

export interface WebsiteSectionMeta {
  /** false = sigue con el contenido provisional de la landing. */
  customized: boolean
  updatedAt: string | null
  updatedBy: string | null
}

export interface CatalogOption {
  id: string
  label: string
}

export interface UploadedPhoto extends CatalogOption {
  width: number
  height: number
}

export interface WebsiteAdmin {
  sections: WebsiteSections
  meta: Record<WebsiteSectionKey, WebsiteSectionMeta>
  /** Fotos de muestra que trae la landing. */
  photos: CatalogOption[]
  uploadedPhotos: UploadedPhoto[]
  spots: CatalogOption[]
  avatars: CatalogOption[]
  limits: { notices: number; activities: number; achievements: number; testimonials: number; calendarDates: number; activityPhotos: number; uploadedPhotos: number }
}
