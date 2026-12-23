export type DisciplinaryFaultType = 'LEVE' | 'GRAVE' | 'MUY_GRAVE';
export type DisciplinarySanctionStatus = 'ACTIVE' | 'FULFILLED' | 'CANCELLED';

export type CitationReason =
  | 'DISCIPLINARY'
  | 'ACADEMIC_PERFORMANCE'
  | 'REPEATED_ABSENCES'
  | 'BEHAVIOR'
  | 'DIRECTIVE_SUMMONS'
  | 'OTHER';

export type CitationStatus =
  | 'PENDING'
  | 'NOTIFIED'
  | 'CONFIRMED_BY_PARENT'
  | 'ATTENDED'
  | 'UNATTENDED'
  | 'CANCELLED';

export type CitationOutcome = 'ATTENDED' | 'UNATTENDED' | 'CANCELLED';

export interface StudentSummary {
  id: string;
  names: string;
  lastNamePaterno: string;
  lastNameMaterno?: string | null;
  rudeCode?: string | null;
  enrollments?: Array<{
    id?: string;
    classroom: {
      id: string;
      level: string;
      grade: string;
      section: string;
      shift?: string;
    };
  }>;
}

export interface DisciplinaryRecord {
  id: string;
  studentId: string;
  student: StudentSummary;
  academicYearId: string;
  incidentDate: string;
  faultType: DisciplinaryFaultType;
  title: string;
  description: string;
  location?: string | null;
  sanction?: string | null;
  sanctionStatus: DisciplinarySanctionStatus;
  witnesses?: string | null;
  reportedBy?: { id: string; fullName: string } | null;
  citations?: Array<{
    id: string;
    citationNumber: string;
    status: CitationStatus;
    scheduledDate: string;
  }>;
  createdAt: string;
}

export interface ParentCitation {
  id: string;
  citationNumber: string;
  studentId: string;
  student: StudentSummary;
  guardianId?: string | null;
  guardian?: {
    id: string;
    names: string;
    lastNamePaterno: string;
    phone?: string | null;
  } | null;
  issuedBy?: { id: string; fullName: string } | null;
  disciplinaryRecord?: { id: string; faultType: string; title: string } | null;
  reason: CitationReason;
  title: string;
  description: string;
  scheduledDate: string;
  location: string;
  status: CitationStatus;
  parentConfirmedAt?: string | null;
  parentResponseNotes?: string | null;
  attendanceMinutes?: string | null;
  attendedAt?: string | null;
  documentFileId?: string | null;
  createdAt: string;
}

export interface CreateDisciplinaryRecordPayload {
  studentId: string;
  academicYearId: string;
  faultType: DisciplinaryFaultType;
  title: string;
  description: string;
  location?: string;
  incidentDate?: string;
  sanction?: string;
  witnesses?: string;
}

export interface CreateParentCitationPayload {
  studentId: string;
  guardianId?: string;
  disciplinaryRecordId?: string;
  reason: CitationReason;
  title: string;
  description: string;
  scheduledDate: string;
  location?: string;
}

export interface ResolveCitationPayload {
  attendanceMinutes: string;
  status?: CitationOutcome;
}

export const CITATION_REASON_LABELS: Record<CitationReason, string> = {
  DISCIPLINARY: 'Falta disciplinaria',
  ACADEMIC_PERFORMANCE: 'Rendimiento académico',
  REPEATED_ABSENCES: 'Inasistencias reiteradas',
  BEHAVIOR: 'Conducta',
  DIRECTIVE_SUMMONS: 'Convocatoria de Dirección',
  OTHER: 'Otro motivo',
};

export const CITATION_STATUS_LABELS: Record<CitationStatus, string> = {
  PENDING: 'Pendiente de envío',
  NOTIFIED: 'Notificada',
  CONFIRMED_BY_PARENT: 'Confirmada por tutor',
  ATTENDED: 'Atendida (con acta)',
  UNATTENDED: 'No asistió',
  CANCELLED: 'Cancelada',
};

export function studentFullName(s?: {
  names?: string;
  lastNamePaterno?: string;
  lastNameMaterno?: string | null;
} | null): string {
  if (!s) return '—';
  return [s.lastNamePaterno, s.lastNameMaterno, s.names]
    .filter(Boolean)
    .join(' ');
}
