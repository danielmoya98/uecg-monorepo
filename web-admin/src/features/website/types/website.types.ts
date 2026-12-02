export type WebsiteSectionKey = 'contact' | 'notices' | 'activities' | 'achievements' | 'testimonials' | 'calendar'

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
  photo: string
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

export interface WebsiteAdmin {
  sections: WebsiteSections
  meta: Record<WebsiteSectionKey, WebsiteSectionMeta>
  photos: CatalogOption[]
  avatars: CatalogOption[]
  limits: { notices: number; activities: number; achievements: number; testimonials: number; calendarDates: number }
}
