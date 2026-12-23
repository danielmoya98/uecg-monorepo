export type WebsiteSectionKey = 'contact' | 'history' | 'notices' | 'activities' | 'achievements' | 'testimonials' | 'calendar' | 'admissions' | 'photos'

export interface WebsiteContact {
  whatsapp: string
  days: string
  hours: string
}

/** Hito de la línea de tiempo del colegio. */
export interface WebsiteMilestone {
  year: string
  title: string
  text: string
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

export interface WebsiteAdmissionItem {
  title: string
  text: string
}

export interface WebsiteAdmissions {
  year: number
  /** Sin fecha: la landing dice «por confirmar». */
  opens: string | null
  closes: string | null
  requirements: WebsiteAdmissionItem[]
  steps: WebsiteAdmissionItem[]
}

export interface WebsiteSections {
  contact: WebsiteContact
  history: { items: WebsiteMilestone[] }
  notices: { items: WebsiteNotice[] }
  activities: { items: WebsiteActivity[] }
  achievements: { items: WebsiteAchievement[] }
  testimonials: { items: WebsiteTestimonial[] }
  calendar: { year: number; dates: WebsiteCalendarDate[] }
  admissions: WebsiteAdmissions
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
  limits: { history: number; notices: number; activities: number; achievements: number; testimonials: number; calendarDates: number; admissionRequirements: number; admissionSteps: number; activityPhotos: number; uploadedPhotos: number }
}
