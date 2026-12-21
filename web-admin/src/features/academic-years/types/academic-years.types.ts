export type AcademicYearStatus = 'PLANNING' | 'ACTIVE' | 'CLOSED'

/** Cómo se califica en la gestión; se fija al crearla y no se cambia. */
export type GradingMode = 'DIRECT_SHEET' | 'PEDAGOGICAL_NOTEBOOK'

export const GRADING_MODE_LABEL: Record<GradingMode, string> = {
  DIRECT_SHEET: 'Planilla directa',
  PEDAGOGICAL_NOTEBOOK: 'Cuaderno pedagógico',
}

export interface AcademicYearData {
  id: string
  year: number
  name: string
  startDate: string
  endDate: string
  status: AcademicYearStatus
  gradingMode?: GradingMode
}

/** Lo que hay para copiar de una gestión a otra. */
export interface ClonePreview {
  source: { id: string; year: number }
  target: { id: string; year: number }
  classrooms: { total: number; existing: number }
  baseRooms: number
  advisors: number
  assignments: { total: number; existing: number; inactiveSubjects: number }
  slots: number
  /** Docentes que ya no trabajan, con las materias que dejan. */
  missingTeachers: { id: string; fullName: string; assignments: number }[]
  teachers: { id: string; fullName: string }[]
}

export interface CloneOptions {
  sourceYearId: string
  cloneBaseRooms: boolean
  cloneAdvisors: boolean
  cloneAssignments: boolean
  cloneSchedule: boolean
  replacements: { teacherId: string; replacementId: string }[]
}

export interface CloneResult {
  sourceYear: number
  targetYear: number
  classrooms: number
  assignments: number
  slots: number
  withoutTeacher: number
  clashes: { level: string; grade: string; section: string; subject: string; dayOfWeek: number; period: string }[]
}

/** Gestión vigente (GET /academic-years/current): incluye sus trimestres. */
export interface CurrentAcademicYear extends AcademicYearData {
  trimesters?: Trimester[]
}

export interface AcademicYearPayload {
  year: number
  name: string
  startDate: string
  endDate: string
  status: AcademicYearStatus
  /** Solo al crear: la API lo rechaza al editar. */
  gradingMode?: GradingMode
}

export interface Trimester {
  id: string
  academicYearId: string
  name: string
  startDate: string
  endDate: string
  isOpen: boolean
}

export type ReadinessStepStatus = 'COMPLETED' | 'IN_PROGRESS' | 'PENDING'

export interface ReadinessStep {
  id: string
  stepNumber: number
  title: string
  description: string
  status: ReadinessStepStatus
  progressLabel: string
  actionUrl: string
  actionLabel: string
}

export interface AcademicYearReadinessResponse {
  academicYear: {
    id: string
    year: number
    status: AcademicYearStatus
  } | null
  percentage: number
  completedSteps: number
  totalSteps: number
  steps: ReadinessStep[]
}

export interface Holiday {
  id: string
  name: string
  /** ISO; la API devuelve una fecha sin hora (YYYY-MM-DD...) */
  date: string
  academicYearId?: string | null
  isRecurring: boolean
}

export interface HolidayPayload {
  name: string
  date: string
  academicYearId?: string
  isRecurring?: boolean
}

/** Evento del colegio: se recuerda el día anterior a quienes corresponde. */
export type SchoolEventAudience = 'ALL' | 'FAMILIES' | 'TEACHERS'

export interface SchoolEventPayload {
  academicYearId: string
  name: string
  /** YYYY-MM-DD */
  date: string
  /** HH:mm */
  time?: string
  audience: SchoolEventAudience
}

export interface SchoolEvent extends Omit<SchoolEventPayload, 'time'> {
  id: string
  time: string | null
}

// ── Temporadas del calendario (descanso pedagógico, horario de invierno, suspensiones) ──
export type CalendarSeasonType = 'PEDAGOGICAL_BREAK' | 'WINTER_SCHEDULE' | 'CLASS_SUSPENSION'
export type ShiftValue = 'MANANA' | 'TARDE' | 'NOCHE'

export interface SeasonPeriodTime {
  classPeriodId: string
  startTime: string
  endTime: string
}

export interface CalendarSeason {
  id: string
  academicYearId: string
  type: CalendarSeasonType
  name: string
  startDate: string
  /** null = hasta nuevo aviso */
  endDate: string | null
  shift: ShiftValue | null
  notes: string | null
  lastNotifiedAt: string | null
  isActive: boolean
  periods: (SeasonPeriodTime & { classPeriod: { name: string; order: number; isBreak: boolean } })[]
  createdBy?: { id: string; fullName: string }
  updatedBy?: { id: string; fullName: string } | null
}

export interface CalendarSeasonPayload {
  academicYearId?: string
  type?: CalendarSeasonType
  name: string
  startDate: string
  endDate: string | null
  shift?: ShiftValue | null
  notes?: string | null
  periods?: SeasonPeriodTime[]
  reason?: string
}

export interface SeasonDefaultPeriod extends SeasonPeriodTime {
  name: string
  order: number
  isBreak: boolean
  normalStartTime: string
  normalEndTime: string
}

export interface SeasonChange {
  id: string
  seasonId: string | null
  action: 'CREATED' | 'UPDATED' | 'DELETED' | 'NOTIFIED'
  before: Record<string, unknown> | null
  after: Record<string, unknown> | null
  reason: string | null
  createdAt: string
  user: { id: string; fullName: string }
}

export interface SchoolDaysSummary {
  target: number
  planned: number
  worked: number
  remaining: number
  difference: number
  reachesTargetOn: string | null
  plannedEndDate: string
  holidayDays: number
  seasons: { id: string; name: string; type: CalendarSeasonType; schoolDaysLost: number }[]
  trimesters: { id: string; name: string; planned: number; worked: number }[]
}

export interface SeasonNotice {
  title: string
  message: string
  roles: string[]
}

export interface SeasonRef {
  id: string
  type: CalendarSeasonType
  name: string
  startDate: string
  endDate: string | null
  shift: ShiftValue | null
}
