export type ObservationKind = 'ACADEMIC' | 'ATTITUDE' | 'SUPPORT' | 'FAMILY'

export interface Observation {
  id: string
  kind: ObservationKind
  text: string
  createdAt: string
  editedAt: string | null
  author: string
  /** `null`: la escribió el asesor como tal. */
  subject: string | null
  year: number
  /** Propia y con menos de 24 horas. */
  canEdit: boolean
}

export interface StudentObservations {
  /** `ALL`: asesor o Dirección. `OWN`: solo las que escribió quien consulta. */
  scope: 'ALL' | 'OWN'
  canWrite: boolean
  isAdvisor: boolean
  /** Materias que dicta (o suple hoy) a este estudiante. */
  subjects: { id: string; name: string }[]
  items: Observation[]
}

export interface ObservationTarget {
  enrollmentId: string
  fullName: string
}
