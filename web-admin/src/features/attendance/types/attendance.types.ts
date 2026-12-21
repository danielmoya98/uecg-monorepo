export interface ScanPayload {
  qrToken: string;
  classPeriodIds?: string[];
  classPeriodId?: string;
  classroomId?: string;
  teacherAssignmentId?: string;
}

export interface MonitorQuery {
  classroomId: string;
  classPeriodId: string;
  date?: string;
}

export interface ManualAttendancePayload {
  enrollmentId: string;
  classPeriodId?: string;
  classPeriodIds?: string[];
  status: 'PRESENT' | 'LATE' | 'ABSENT' | 'EXCUSED';
}

export interface DailyBlock {
  id: string;
  startTime: string;
  endTime: string;
  subjectName: string;
  teacherName?: string;
  teacherAssignmentId?: string;
  classPeriodIds: string[];
  classroomId: string;
  classroom: {
    grade: string;
    section: string;
    level: string;
  };
  isWinterSchedule?: boolean;
  /** Temporada de invierno vigente que fija las horas del bloque. */
  season?: { id: string; name: string; startDate: string; endDate: string | null } | null;
  originalStartTime?: string;
  originalEndTime?: string;
  isSubstitution?: boolean;
  /** Clase propia que hoy dicta un suplente: el titular no toma lista. */
  coveredBy?: string | null;
}

export interface BulkAttendanceRecord {
  enrollmentId: string;
  status: 'PRESENT' | 'LATE' | 'ABSENT' | 'EXCUSED';
  justificationId?: string;
}

export interface BulkAttendancePayload {
  classroomId: string;
  teacherAssignmentId?: string;
  classPeriodId?: string;
  classPeriodIds?: string[];
  date: string;
  records: BulkAttendanceRecord[];
}

export interface AttendanceSettings {
  enableQrAttendance: boolean;
  enableBiometricAttendance: boolean;
  lateToleranceMinutes: number;
  absentToleranceMinutes: number;
  notificationFrequency: string;
}

export interface AttendanceRecord {
  id: string;
  date: string;
  status: 'PRESENT' | 'LATE' | 'ABSENT' | 'EXCUSED';
  classPeriod: {
    id: string;
    name: string;
    startTime: string;
  };
}

export interface StudentAttendanceStatus {
  studentId: string;
  enrollmentId: string;
  fullName: string;
  status: 'PENDING' | 'PRESENT' | 'LATE' | 'ABSENT' | 'EXCUSED';
  timestamp?: string;
}

export interface MonitorSummary {
  total: number;
  present: number;
  late: number;
  absent: number;
  pending: number;
}

export interface MonitorResponse {
  data: StudentAttendanceStatus[];
  summary: MonitorSummary;
}

/** Justificación ya presentada de un estudiante. */
export type StudentJustification = Omit<PendingJustification, 'enrollment'>

/** Solicitud de justificación enviada por un tutor (pendiente de revisión). */
export interface PendingJustification {
  id: string
  startDate: string
  endDate: string
  reason: string
  status: 'PENDING' | 'APPROVED' | 'REJECTED'
  /** Presente si el tutor adjuntó el certificado. */
  documentFileId?: string | null
  createdAt: string
  enrollment: {
    id: string
    student: {
      id: string
      names: string
      lastNamePaterno: string
      lastNameMaterno?: string | null
    }
    classroom?: { grade: string; section: string; level: string } | null
  }
}

/** Resumen del día para Dirección (GET /attendance/today-summary). */
export interface TodaySummary {
  date: string
  noActiveYear?: boolean
  nonSchoolDay?: boolean
  reason?: string
  /** Clases del día: los periodos seguidos de la misma materia cuentan como una. */
  periods?: {
    total: number
    ended: number
    inProgress: number
    registered: number
    unregisteredCount: number
  }
  students?: {
    students: number
    withRecords: number
    fullyPresent: number
    absentDay: number
    partialAbsence: number
    escapes: number
    late: number
    justified: number
  }
  unregistered?: {
    classroomId: string
    classroom: string
    period: string
    subject: string
    teacher: string
    endTime: string
  }[]
  escapes?: { studentId: string; name: string; classroom: string; detail: string }[]
  classrooms?: { classroomId: string; label: string; students: number; absent: number; late: number }[]
}
