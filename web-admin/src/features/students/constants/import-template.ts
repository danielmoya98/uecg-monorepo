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
  { key: 'Fecha_Nacimiento', label: 'Fecha de nacimiento', required: true, example: '18/05/2012', hint: 'DD/MM/AAAA o AAAA-MM-DD' },
  { key: 'Genero', label: 'Género', required: true, example: 'MASCULINO', hint: 'MASCULINO o FEMENINO' },
  { key: 'RUDE', label: 'Código RUDE', required: false, example: '', hint: 'Si ya figura en el SIE (sin espacios)' },
  { key: 'Tipo_Inscripcion', label: 'Tipo de inscripción', required: false, example: 'NUEVO', hint: 'NUEVO, ANTIGUO, TRASPASO o EXTRANJERO' },
  { key: 'CI_Tutor', label: 'C.I. del tutor', required: true, example: '4567890' },
  { key: 'Nombres_Tutor', label: 'Nombres del tutor', required: true, example: 'MARIA' },
  { key: 'Paterno_Tutor', label: 'Apellido paterno del tutor', required: false, example: 'MAMANI' },
  { key: 'Celular_Tutor', label: 'Celular del tutor', required: false, example: '71234567' },
  { key: 'Parentesco', label: 'Parentesco', required: false, example: 'MADRE', hint: 'PADRE, MADRE o el parentesco del tutor (ABUELA, TÍO…)' },
]

/** Formatos que acepta la API (el .csv no se admite). */
export const IMPORT_EXTENSIONS = ['xlsx', 'xls'] as const
export const IMPORT_MAX_BYTES = 5 * 1024 * 1024

/** Dato de la plantilla → encabezado de la hoja. */
export type ColumnMapping = Record<string, string>

/** Obligatorios que todavía no tienen columna. */
export const missingColumns = (mapping: ColumnMapping) => IMPORT_COLUMNS.filter((c) => c.required && !mapping[c.key])

export interface ImportPreviewRow {
  /** Número de fila en Excel. */
  row: number
  name: string
  errors: string[]
  warnings: string[]
}

/** Resultado de POST /students/import-excel/:gestión/preview. */
export interface ImportPreview {
  headers: string[]
  /** Primer dato de cada columna. */
  samples: Record<string, string>
  mapping: ColumnMapping
  freeSeats: number
  total: number
  errorCount: number
  warningCount: number
  rows: ImportPreviewRow[]
}

/** Resultado de POST /students/import-excel. */
export interface ImportResult {
  successCount: number
  errorCount: number
  errors: string[]
  /** Importados cuya ficha RUDE (secciones III a V) aún está vacía. */
  pendingRudeCount?: number
}
