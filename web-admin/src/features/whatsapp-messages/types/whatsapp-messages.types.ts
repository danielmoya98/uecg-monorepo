export interface WhatsappGuardian {
  id: string
  fullName: string
  relationship: string
  phone: string | null
  /** Listo para `wa.me`; `null` si no hay número o no sirve. */
  whatsapp: string | null
  hasApp: boolean
}

export interface WhatsappMessage {
  kind: string
  label: string
  /** Solo queda `{tutor}` por llenar. `null` cuando hay `missing`. */
  text: string | null
  /** Por qué ahora no se puede usar. */
  missing: string | null
}

export interface WhatsappDrafts {
  guardians: WhatsappGuardian[]
  messages: WhatsappMessage[]
}

export interface WhatsappTemplate {
  kind: string
  label: string
  variables: string[]
  body: string
  original: string
}

/** A quién se escribe y con qué mensaje empezar. */
export interface WhatsappTarget {
  studentId: string
  studentName: string
  kind?: 'CITATION' | 'MEETING'
  citationId?: string
  meetingId?: string
  guardianId?: string
}
