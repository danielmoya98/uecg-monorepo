export type SubstitutionStatus = 'ACTIVE' | 'COMPLETED' | 'CANCELLED';

export interface TeacherUserRef {
  id: string;
  fullName: string;
  email: string;
}

export interface TeacherSubstitution {
  id: string;
  teacherAssignmentId: string;
  originalTeacherId: string;
  substituteTeacherId: string;
  startDate: string;
  endDate: string;
  reason?: string | null;
  status: SubstitutionStatus;
  createdById?: string | null;
  createdAt: string;
  updatedAt: string;
  teacherAssignment?: {
    id: string;
    classroom?: {
      id: string;
      grade: string;
      section: string;
    };
    subject?: {
      id: string;
      name: string;
      code: string;
    };
  };
  originalTeacher?: TeacherUserRef;
  substituteTeacher?: TeacherUserRef;
  createdBy?: {
    id: string;
    fullName: string;
  } | null;
}

export interface CreateSubstitutionPayload {
  teacherAssignmentId: string;
  substituteTeacherId: string;
  startDate: string;
  endDate: string;
  reason?: string;
}

export interface SubstituteConflict {
  /** 1 = lunes … 7 = domingo. */
  dayOfWeek: number;
  periodName: string;
  /** Su propia clase, otra suplencia que ya cubre, o un día en que lo suplen a él. */
  reason: 'OWN' | 'COVERING' | 'ABSENT';
  subject: string | null;
  classroom: { grade: string; section: string; level: string } | null;
}

export interface SubstituteCandidate {
  id: string;
  fullName: string;
  /** Periodos por cubrir en los que no puede; 0 = libre en todos. */
  busyLessons: number;
  conflicts: SubstituteConflict[];
  sameSubject: boolean;
  sameClassroom: boolean;
  atSchool: boolean;
  maxLoad: number;
}

/** Docentes del que mejor puede suplir al que menos. */
export interface SubstituteSuggestions {
  lessonDays: number;
  lessonCount: number;
  candidates: SubstituteCandidate[];
}

export interface QuerySubstitutionsParams {
  status?: SubstitutionStatus;
  teacherId?: string;
  classroomId?: string;
}
