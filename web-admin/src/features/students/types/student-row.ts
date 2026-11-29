/** Estudiante tal como llega dentro de una inscripción (GET /enrollments). */
export interface EnrollmentStudent {
  id?: string
  names?: string
  lastNamePaterno?: string
  lastNameMaterno?: string
  ci?: string
  rudeCode?: string
  gender?: string
  birthDate?: string
}

/** Inscripción cruda de la API (lo que usa Población escolar). */
export interface RawEnrollment {
  id: string
  studentId?: string
  status?: string
  student?: EnrollmentStudent
  classroom?: { id?: string; level?: string; grade?: string; section?: string; shift?: string }
  receivedDocuments?: { physicalFolder?: boolean }
}

/** Fila de Población escolar (tabla, cuadrícula, menús y cajones del estudiante). */
export interface StudentRow {
  /** Id de la inscripción. */
  id: string
  studentId?: string
  student?: EnrollmentStudent
  studentName: string
  names: string
  lastNamePaterno: string
  lastNameMaterno: string
  ci: string
  rudeCode: string
  gender: string
  /** Etiqueta legible del curso. */
  classroom: string
  /** Curso como datos (para el carnet y documentos). */
  classroomInfo?: RawEnrollment['classroom']
  status: string
  hasPhysicalFolder: boolean
}
