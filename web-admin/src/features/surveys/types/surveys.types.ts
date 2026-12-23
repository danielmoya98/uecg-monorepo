export interface SurveyClassroom {
  id: string
  level: string
  grade: string
  section: string
  shift: string
}

export interface Survey {
  id: string
  question: string
  /** AAAA-MM-DD, último día para responder. */
  closesOn: string
  open: boolean
  wholeSchool: boolean
  classroomIds: string[]
  createdBy: string
  families: number
  familiesReplied: number
  answers: number
  /** `votes` es null mientras haya tan pocas respuestas que delatarían a alguien. */
  options: { id: string; text: string; votes: number | null }[]
}

export interface SurveyList {
  minAnswers: number
  classrooms: SurveyClassroom[]
  surveys: Survey[]
}

export interface SurveyPayload {
  question: string
  options: string[]
  closesOn: string
  /** Vacío: todo el colegio. */
  classroomIds: string[]
}
