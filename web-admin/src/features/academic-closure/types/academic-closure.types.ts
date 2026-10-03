export type PromotionStatus =
  | 'PENDING'
  | 'PROMOVIDO'
  | 'RETENIDO'
  | 'EGRESADO'
  | 'RETIRADO'
  | 'ABANDONO';

export interface SubjectGradeSummary {
  subjectId: string;
  subjectName: string;
  t1: number | null;
  t2: number | null;
  t3: number | null;
  annualAverage: number | null;
  needsDecemberExam: boolean;
  decemberScore: number | null;
  finalScore: number | null;
  isApproved: boolean;
}

export interface StudentAnnualSummary {
  enrollmentId: string;
  studentId: string;
  rudeCode: string | null;
  fullName: string;
  promotionStatus: PromotionStatus;
  promotionNotes: string | null;
  gradesBySubject: SubjectGradeSummary[];
}

export interface AnnualSheetResponse {
  classroom: {
    id: string;
    level: string;
    grade: string;
    section: string;
    academicYear: number;
  };
  trimesters: Array<{
    id: string;
    order: number;
    name: string;
    isOpen: boolean;
  }>;
  subjects: Array<{
    id: string;
    name: string;
    code: string | null;
    teacher: string;
  }>;
  students: StudentAnnualSummary[];
}

export interface CalculateAnnualAveragesPayload {
  academicYearId: string;
  classroomId?: string;
}

export interface RecordDecemberExamPayload {
  enrollmentId: string;
  subjectId: string;
  decemberScore: number;
  notes?: string;
}

export interface GeneratePromotionDictamenPayload {
  academicYearId: string;
  classroomId?: string;
}

export interface MigrateEnrollmentsPayload {
  sourceAcademicYearId: string;
  targetAcademicYearId: string;
  targetStatus?: 'INSCRITO' | 'REVISION_SIE';
  defaultSectionFallback?: string;
}

export interface MigrationResult {
  message: string;
  promotedMigrated: number;
  retainedMigrated: number;
  graduatedSkipped: number;
  totalMigrated: number;
  warnings: string[];
}
