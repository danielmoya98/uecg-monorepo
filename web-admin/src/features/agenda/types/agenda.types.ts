export type AgendaKind = 'EXAM' | 'TASK'

export interface AgendaItem {
  id: string
  kind: AgendaKind
  title: string
  notes: string | null
  /** AAAA-MM-DD */
  date: string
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
}
