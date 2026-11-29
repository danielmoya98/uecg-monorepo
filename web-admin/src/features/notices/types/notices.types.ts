export type NoticeType = 'INFO' | 'SUCCESS' | 'WARNING' | 'CRITICAL' | 'ACTION_REQUIRED'

export type ClassroomTarget = 'PADRE' | 'ESTUDIANTE' | 'DOCENTE'

export interface NoticeAudience {
  roles: string[]
  classroomIds: string[]
  classroomTargets: ClassroomTarget[]
}

export interface NoticePayload extends NoticeAudience {
  title: string
  message: string
  type: NoticeType
  link?: string
}

export interface AudienceOptions {
  roles: { name: string; description: string | null; users: number }[]
  classrooms: { id: string; label: string }[]
}

export interface AudiencePreview {
  total: number
  withDevice: number
  byGroup: { label: string; count: number }[]
}

export interface NoticeRecord {
  id: string
  title: string
  message: string
  type: NoticeType
  link?: string | null
  audience: NoticeAudience
  recipientsCount: number
  pushSent: number
  pushFailed: number
  createdAt: string
  sender: { id: string; fullName: string }
}

export interface NoticeHistory {
  data: NoticeRecord[]
  meta: { total: number; page: number; limit: number; totalPages: number }
}
