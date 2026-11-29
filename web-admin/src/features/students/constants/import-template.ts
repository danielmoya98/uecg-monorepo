/**
 * Columnas que lee la API al importar (api/src/students/students.service.ts → importFromExcel).
 * Los nombres deben coincidir EXACTAMENTE con el encabezado de la hoja.
 */
export interface ImportColumn {
  key: string
  label: string
  required: boolean
  example: string
  hint?: string
}

export const IMPORT_COLUMNS: ImportColumn[] = [
  { key: 'Nombres', label: 'Nombres del estudiante', required: true, example: 'JUAN CARLOS' },
  { key: 'Apellido_Paterno', label: 'Apellido paterno', required: false, example: 'PEREZ' },
  { key: 'Apellido_Materno', label: 'Apellido materno', required: false, example: 'MAMANI' },
  { key: 'CI_Estudiante', label: 'C.I. del estudiante', required: true, example: '12345678' },
  { key: 'Fecha_Nacimiento', label: 'Fecha de nacimiento', required: false, example: '2012-05-18', hint: 'AAAA-MM-DD' },
  { key: 'Genero', label: 'Género', required: false, example: 'MASCULINO', hint: 'MASCULINO o FEMENINO' },
  { key: 'RUDE', label: 'Código RUDE', required: false, example: '' , hint: 'Si ya lo tiene' },
  { key: 'CI_Tutor', label: 'C.I. del tutor', required: true, example: '4567890' },
  { key: 'Nombres_Tutor', label: 'Nombre completo del tutor', required: true, example: 'MARIA MAMANI' },
]

/** Formatos que acepta la API (el .csv no se admite). */
export const IMPORT_EXTENSIONS = ['xlsx', 'xls'] as const
export const IMPORT_MAX_BYTES = 5 * 1024 * 1024

/** Resultado de POST /students/import-excel. */
export interface ImportResult {
  successCount: number
  errorCount: number
  errors: string[]
}
