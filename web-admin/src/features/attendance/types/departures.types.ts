export type DepartureType =
  | 'TUTOR_PICKUP'
  | 'AUTONOMOUS'
  | 'TEMPORARY_PASS'
  | 'AUTHORIZED_EARLY_LEAVE';

export type TemporaryPassStatus = 'ACTIVE' | 'USED' | 'EXPIRED' | 'CANCELLED';

export interface VerifiedGuardian {
  id: string;
  fullName: string;
  ci: string;
  phone?: string;
  relationship: string;
  canPickUp: boolean;
  pickupNotes?: string;
  isEmergencyContact: boolean;
}

export interface VerifiedStudent {
  id: string;
  fullName: string;
  rude: string;
  photoUrl?: string;
  currentGrade?: string;
  currentLevel?: 'PRIMARIA' | 'SECUNDARIA' | string;
  allowsAutonomousDeparture: boolean;
  guardians: VerifiedGuardian[];
}

export interface VerifiedPass {
  id: string;
  token: string;
  guestNames: string;
  guestLastNamePaterno: string;
  guestLastNameMaterno?: string;
  guestCi: string;
  guestPhone: string;
  relationship: string;
  validUntil: string;
  reason?: string;
  status: TemporaryPassStatus;
  student: {
    id: string;
    fullName: string;
    currentGrade?: string;
    currentLevel?: string;
    photoUrl?: string;
  };
  guardian?: {
    id: string;
    fullName: string;
    phone?: string;
  };
}

export interface VerifyScanResponse {
  isPass: boolean;
  student?: VerifiedStudent;
  pass?: VerifiedPass;
  currentScheduleSlot?: {
    subject: string;
    teacher: string;
    period: string;
    timeRange: string;
  } | null;
}

export interface RecordDeparturePayload {
  studentId: string;
  departureType: DepartureType;
  guardianId?: string;
  temporaryPassId?: string;
  notes?: string;
  gatekeeperDevice?: string;
}

export interface HallwayCheckResponse {
  student: {
    id: string;
    fullName: string;
    rude: string;
    classroom?: string;
    photoUrl?: string;
  };
  isInClass: boolean;
  currentSlot: {
    subject: string;
    teacher: string;
    period: string;
    timeRange: string;
    classroom: string;
  } | null;
  logId: string;
}

export interface StudentDepartureRecord {
  id: string;
  departureTime: string;
  departureType: DepartureType;
  notes?: string;
  gatekeeperDevice?: string;
  student: {
    id: string;
    fullName: string;
    rude: string;
    photoUrl?: string;
    enrollments?: Array<{
      classroom: {
        grade: string;
        section: string;
        level: string;
      };
    }>;
  };
  guardian?: {
    id: string;
    fullName: string;
    relationship?: string;
    phone?: string;
  };
  temporaryPass?: {
    id: string;
    guestNames: string;
    guestLastNamePaterno: string;
    guestCi: string;
    relationship: string;
  };
  registeredBy?: {
    id: string;
    fullName: string;
  };
}

export interface DeparturesHistoryResponse {
  items: StudentDepartureRecord[];
  total: number;
  page: number;
  limit: number;
  pages: number;
}

// ── Contrato real de la API de portería (GET /departures/*) ─────────────────

export interface DepartureRow {
  id: string
  studentId: string
  studentName: string
  rudeCode: string | null
  classroom: string
  departureType: DepartureType
  pickedUpByName: string
  pickedUpByCi: string | null
  relationship: string
  verifiedBy: string
  timestamp: string
  crossNotifiedCount: number
  notes: string | null
}

export interface PagedResult<T> {
  items: T[]
  total: number
  page: number
  totalPages: number
}

export interface PorteriaSummary {
  date: string
  total: number
  byType: Record<'TUTOR_PICKUP' | 'TEMPORARY_PASS' | 'AUTONOMOUS', number>
  byHour: { hour: number; count: number }[]
  hallwayChecks: number
  hallwayWithoutPass: number
  activeTemporaryPasses: number
}

export type PassStatus = 'ACTIVE' | 'USED' | 'EXPIRED' | 'CANCELLED'

export interface DayPass {
  id: string
  studentId: string
  studentName: string
  classroom: string
  authorizedPersonName: string
  authorizedPersonCi: string
  relationship: string
  validUntil: string
  status: PassStatus
  requestedBy: string
  usedAt: string | null
  verifiedBy: string | null
  notes: string | null
}

export interface DayPasses {
  date: string
  counts: Record<PassStatus, number>
  items: DayPass[]
}

export interface HallwayCheckRow {
  id: string
  studentId: string
  studentName: string
  rudeCode: string | null
  classroom: string
  expectedSubject: string | null
  expectedTeacher: string | null
  hasHallwayPass: boolean
  reason: string | null
  inspector: string
  timestamp: string
}
