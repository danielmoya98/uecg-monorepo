export type FamilyAnswer = 'YES' | 'NO' | 'PENDING'

export interface MeetingClassroom {
  id: string
  level: string
  grade: string
  section: string
  shift: string
}

export interface ParentMeeting {
  id: string
  title: string
  topics: string | null
  /** AAAA-MM-DD */
  date: string
  time: string
  place: string
  wholeSchool: boolean
  classroomIds: string[]
  createdBy: string
  status: 'UPCOMING' | 'PAST' | 'CANCELLED'
  canCancel: boolean
  canMarkAttendance: boolean
}

export interface ParentMeetingSummary extends ParentMeeting {
  /** Por familia. Para el asesor, solo las de su curso. */
  totals: Record<FamilyAnswer | 'families' | 'attended', number>
}

export interface MeetingGuardian {
  id: string
  fullName: string
  relationship: string
  hasApp: boolean
  attending: boolean | null
  comment: string | null
  attended: boolean
}

export interface MeetingFamily {
  enrollmentId: string
  studentId: string
  student: string
  classroom: MeetingClassroom
  answer: FamilyAnswer
  guardians: MeetingGuardian[]
}

export interface ParentMeetingDetail extends ParentMeeting {
  rows: MeetingFamily[]
}

export interface ParentMeetingList {
  /** Dirección. El asesor solo convoca a su curso. */
  canInviteAll: boolean
  classrooms: MeetingClassroom[]
  meetings: ParentMeetingSummary[]
}

export interface ParentMeetingPayload {
  title: string
  topics?: string
  date: string
  time: string
  place: string
  /** Vacío: todo el colegio. */
  classroomIds: string[]
}
