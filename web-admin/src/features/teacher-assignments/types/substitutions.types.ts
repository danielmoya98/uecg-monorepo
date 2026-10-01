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

export interface QuerySubstitutionsParams {
  status?: SubstitutionStatus;
  teacherId?: string;
  classroomId?: string;
}
