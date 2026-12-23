export type AgendaKind = 'EXAM' | 'TASK'

export interface AgendaItem {
  id: string
  kind: AgendaKind
  title: string
  notes: string | null
  /** AAAA-MM-DD */
  date: string
  /** Hasta cuándo se entrega por la app; sin esto, en clase. */
  submitBy?: string | null
}

export interface AssignmentAgenda {
  /** Falso para el titular mientras lo suplen. */
  canWrite: boolean
  isNotebookMode: boolean
  items: AgendaItem[]
}

export interface CreateAgendaItem {
  kind: AgendaKind
  title: string
  notes?: string
  date: string
  /** HH:mm. Solo tareas que se entregan por la app. */
  submitTime?: string
  acceptsLate?: boolean
}

export interface OnlineHomework {
  id: string
  title: string
  submitBy: string
  acceptsLate: boolean
  students: number
  submitted: number
  toReview: number
}

export interface HomeworkSubmission {
  id: string
  text: string | null
  hasDocument: boolean
  submittedAt: string
  late: boolean
  feedback: string | null
  /** Falso también si el estudiante cambió su entrega después del comentario. */
  reviewed: boolean
}

export interface HomeworkRoster {
  id: string
  title: string
  notes: string | null
  submitBy: string
  acceptsLate: boolean
  canReview: boolean
  students: { enrollmentId: string; name: string; submission: HomeworkSubmission | null }[]
}
