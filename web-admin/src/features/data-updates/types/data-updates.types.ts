export interface Student {
  id: string;
  names: string;
  lastNamePaterno: string;
  lastNameMaterno?: string;
  ci: string;
  birthDate?: string;
  rudeCode?: string;
}

export interface Enrollment {
  id: string;
  student: Student;
  classroom?: {
    id: string;
    grade: string;
    section: string;
    level: string;
  };
}

/** Solicitud pendiente de la lista (el detalle de cambios se pide aparte). */
export interface DataUpdateRequest {
  id: string;
  createdAt: string;
  enrollmentId: string;
  status?: "PENDING" | "APPROVED" | "REJECTED";
  /** Nº de campos que realmente difieren del expediente actual. */
  changesCount?: number;
  enrollment?: Enrollment;
}

export interface DiffFieldChange {
  key: string;
  label: string;
  /** null = sin dato */
  from: string | null;
  to: string | null;
}

export interface DiffSection {
  key: string;
  title: string;
  changes: DiffFieldChange[];
}

export interface DiffGuardian {
  kind: "added" | "changed";
  name: string;
  relationship: string;
  ci: string;
  changes: DiffFieldChange[];
}

/** Respuesta de GET /data-updates/:id/diff */
export interface DataUpdateDiff {
  id: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  createdAt: string;
  rejectionReason?: string | null;
  student: {
    names: string;
    lastNamePaterno?: string | null;
    lastNameMaterno?: string | null;
    ci?: string | null;
    rudeCode?: string | null;
  };
  classroom: { grade: string; section: string; level: string } | null;
  totalChanges: number;
  sections: DiffSection[];
  guardians: DiffGuardian[];
  canApprove: boolean;
  blockedReason: string | null;
}

export interface BroadcastProjection {
  push: number;
  email: number;
  whatsapp: number;
  unreachable: number;
}

export interface BroadcastPreviewData {
  total: number;
  projection: BroadcastProjection;
}

export interface WhatsappTask {
  studentName: string;
  whatsappLink: string;
}

export interface BroadcastResponse {
  message: string;
  stats?: {
    pendingWhatsApp?: WhatsappTask[];
  };
}

export interface Option {
  value: string;
  label: string;
}

export interface Classroom {
  id: string;
  grade: string;
  section: string;
  level: string;
}

// ── Formulario público de actualización RUDE (enlace enviado al tutor) ─────────

export interface RudeGuardianForm {
  relationship: string
  names?: string
  lastNamePaterno?: string
  lastNameMaterno?: string
  ci?: string
  phone?: string
  occupation?: string
}

/** Campos editables del expediente (todos texto; los selects envían su valor tal cual). */
export interface PublicRudeForm {
  names?: string
  lastNamePaterno?: string
  lastNameMaterno?: string
  ci?: string
  complement?: string
  birthDate?: string
  birthDepartment?: string
  gender?: string
  department?: string
  province?: string
  municipality?: string
  zone?: string
  street?: string
  houseNumber?: string
  phone?: string
  cellphone?: string
  nativeLanguage?: string
  culturalIdentity?: string
  water?: string
  electricity?: string
  sewage?: string
  guardians: RudeGuardianForm[]
}

export type PublicRudeField = Exclude<keyof PublicRudeForm, 'guardians'>

/** GET /data-updates/public/verify/:token */
export interface PublicRudeVerifyResponse {
  enrollmentId?: string
  rudeCode?: string
  student?: { names?: string; lastNamePaterno?: string; lastNameMaterno?: string }
  formData?: Partial<PublicRudeForm>
  /** Formato anidado antiguo (se tolera). */
  data?: PublicRudeVerifyResponse
}

/** POST /data-updates/public/submit/:token */
export interface PublicRudeSubmitResponse {
  changesCount?: number
}
