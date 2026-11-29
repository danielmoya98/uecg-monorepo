export interface PendingEnrollment {
  id: string;
  names: string;
  lastNamePaterno: string;
  lastNameMaterno?: string;
  ci: string;
  enrollmentType: "NUEVO" | "ANTIGUO" | "TRASPASO" | "EXTRANJERO";
  createdAt: string;
  rudeCode?: string;
}

/** Fila de la bandeja de Inscripciones (tabla y cuadrícula). */
export interface EnrollmentRow {
  id: string;
  studentName: string;
  ci: string;
  type: string;
  date: string;
  status?: string;
  rudeCode?: string;
  /** Curso legible («Primero "A"») o «Sin asignar». */
  classroom: string;
}

export interface EnrollmentMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface EnrollmentsQueryResponse {
  data: PendingEnrollment[];
  meta: EnrollmentMeta;
}

export interface Sibling {
  names: string;
  classroom: string;
}

export interface GuardianPivot {
  relationship: string;
  guardian: {
    ci: string;
    names: string;
    lastNamePaterno: string;
    lastNameMaterno?: string;
    phone: string;
  };
}

/** Tutor tal como lo devuelve EnrollmentsService.getDetails (pivote ya aplanado). */
export interface EnrollmentGuardian {
  id?: string;
  relationship: string;
  ci?: string;
  names?: string;
  lastNamePaterno?: string;
  lastNameMaterno?: string;
  phone?: string;
  occupation?: string;
  jobTitle?: string | null;
  expedition?: string | null;
  educationLevel?: string;
  livesWithStudent?: boolean;
}

/** Estudiante dentro del detalle de inscripción (GET /enrollments/:id). */
export interface EnrollmentStudentDetail {
  id?: string;
  ci?: string;
  complement?: string | null;
  expedition?: string | null;
  names: string;
  lastNamePaterno: string;
  lastNameMaterno?: string;
  rudeCode?: string | null;
  gender?: string;
  birthDate?: string;
  birthCountry?: string | null;
  birthDepartment?: string | null;
  hasDisability?: boolean;
  disabilityType?: string | null;
  disabilityCode?: string | null;
  disabilityDegree?: string | null;
  hasAutism?: boolean;
  autismType?: string | null;
  hasExtraordinaryTalent?: boolean;
  talentType?: string | null;
  talentIQ?: number | string | null;
  documentType?: string;
  birthProvince?: string | null;
  birthLocality?: string | null;
  certOficialia?: string | null;
  certLibro?: string | null;
  certPartida?: string | null;
  certFolio?: string | null;
  disabilityRegistry?: string | null;
  disabilityOrigin?: string | null;
  learningDisabilityStatus?: string;
  learningDisabilityTypes?: string[];
  guardians?: EnrollmentGuardian[];
}

/** Ficha socioeconómica RUDE (dirección, servicios, idioma). */
export interface RudeRecordDetail {
  department?: string | null;
  province?: string | null;
  municipality?: string | null;
  locality?: string | null;
  zone?: string | null;
  street?: string | null;
  houseNumber?: string | null;
  phone?: string | null;
  cellphone?: string | null;
  nativeLanguage?: string | null;
  culturalIdentity?: string | null;
  water?: boolean | null;
  bathroom?: boolean | null;
  sewage?: boolean | null;
  electricity?: boolean | null;
  garbage?: boolean | null;
  internetAccess?: string[];
  internetFrequency?: string | null;
  frequentLanguages?: string[];
  nearestHealthCenter?: boolean;
  healthCareLocations?: string[];
  healthCenterVisits?: string | null;
  healthInsurance?: boolean;
  housingType?: string | null;
  didWork?: string | null;
  workType?: string | null;
  workedMonths?: string[];
  transportType?: string | null;
  transportTime?: string | null;
  abandonedLastYear?: boolean | null;
  abandonReasons?: string[];
  livesWith?: string | null;
}

export interface EnrollmentDetails {
  id: string;
  rudeCode?: string;
  enrollmentType: string;
  createdAt: string;
  student?: EnrollmentStudentDetail;
  rudeRecord?: RudeRecordDetail | null;
  /** Nombre antiguo de la ficha (se tolera). */
  rudeData?: RudeRecordDetail | null;
  siblings?: Sibling[];
}
