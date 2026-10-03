export type DisciplinaryFaultType = 'LEVE' | 'GRAVE' | 'MUY_GRAVE';
export type DisciplinarySanctionStatus = 'PENDING' | 'FULFILLED' | 'UNFULFILLED';

export type CitationReason =
  | 'DISCIPLINARY_FAULT'
  | 'ACADEMIC_PERFORMANCE'
  | 'UNJUSTIFIED_ABSENCES'
  | 'URGENT_ADMINISTRATIVE'
  | 'OTHER';

export type CitationStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'RESOLVED'
  | 'NO_SHOW'
  | 'CANCELLED';

export interface DisciplinaryRecord {
  id: string;
  studentId: string;
  student: {
    id: string;
    firstName: string;
    lastName: string;
    rudeCode: string;
    enrollments?: Array<{
      classroom: {
        id: string;
        name: string;
        grade: number;
        parallel: string;
        level: string;
      };
    }>;
  };
  academicYearId: string;
  incidentDate: string;
  faultType: DisciplinaryFaultType;
  description: string;
  reparatoryAction?: string | null;
  sanctionStatus: DisciplinarySanctionStatus;
  registeredById: string;
  registeredBy?: {
    id: string;
    firstName: string;
    lastName: string;
  };
  createdAt: string;
}

export interface ParentCitation {
  id: string;
  serialNumber: string;
  studentId: string;
  student: {
    id: string;
    firstName: string;
    lastName: string;
    rudeCode: string;
    enrollments?: Array<{
      classroom: {
        id: string;
        name: string;
        grade: number;
        parallel: string;
      };
    }>;
  };
  guardianId: string;
  guardian: {
    id: string;
    user: {
      firstName: string;
      lastName: string;
      email?: string;
      phone?: string;
    };
  };
  issuedById: string;
  issuedBy?: {
    id: string;
    firstName: string;
    lastName: string;
  };
  reason: CitationReason;
  detailedReason: string;
  scheduledAt: string;
  location: string;
  status: CitationStatus;
  confirmedAt?: string | null;
  parentNotes?: string | null;
  meetingMinutes?: string | null;
  resolvedAt?: string | null;
  createdAt: string;
}

export interface CreateDisciplinaryRecordPayload {
  studentId: string;
  incidentDate: string;
  faultType: DisciplinaryFaultType;
  description: string;
  reparatoryAction?: string;
}

export interface CreateParentCitationPayload {
  studentId: string;
  guardianId: string;
  reason: CitationReason;
  detailedReason: string;
  scheduledAt: string;
  location?: string;
}

export interface ResolveCitationPayload {
  status: CitationStatus;
  meetingMinutes: string;
}
