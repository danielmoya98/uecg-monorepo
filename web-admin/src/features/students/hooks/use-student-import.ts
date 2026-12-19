import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { toast } from 'sonner'
import { apiErrorMessage, type ApiError } from '@/shared/api/api-error'
import { buildXlsx } from '@/shared/utils/xlsx-writer'
import { downloadBlob } from '@/shared/utils/download'
import { StudentsService, type ImportParams } from '../api/students.service'
import {
  IMPORT_COLUMNS,
  IMPORT_EXTENSIONS,
  IMPORT_MAX_BYTES,
  type ColumnMapping,
  type ImportPreview,
  type ImportResult,
} from '../constants/import-template'

interface Options {
  academicYearId?: string
  classroomId: string
  status: string
}

/** Plantilla .xlsx con los encabezados que la API reconoce sin relacionar nada. */
export function downloadImportTemplate() {
  const blob = buildXlsx(
    [IMPORT_COLUMNS.map((c) => c.key), IMPORT_COLUMNS.map((c) => c.example)],
    { sheetName: 'Estudiantes', widths: IMPORT_COLUMNS.map((c) => Math.max(14, c.key.length + 4)) },
  )
  downloadBlob(blob, 'plantilla_importacion_estudiantes.xlsx')
  toast.success('Plantilla descargada. Complete una fila por estudiante y borre la fila de ejemplo.')
}

/** Archivo, relación de columnas, revisión previa e importación de una lista de estudiantes. */
export function useStudentImport({ academicYearId, classroomId, status }: Options) {
  const [file, setFile] = useState<File | null>(null)
  const [mapping, setMapping] = useState<ColumnMapping>({})
  const [review, setReview] = useState<{ key: string; data: ImportPreview } | null>(null)
  const [result, setResult] = useState<ImportResult | null>(null)

  /** Con qué datos se hizo la revisión: si algo cambia, hay que revisar otra vez. */
  const keyOf = (m: ColumnMapping) => JSON.stringify([classroomId, status, m])

  const previewMutation = useMutation({
    mutationFn: (params: ImportParams) => StudentsService.previewImport(academicYearId!, params),
    onError: (error: ApiError) => toast.error(apiErrorMessage(error, 'No se pudo revisar el archivo Excel')),
  })
  const importMutation = useMutation({
    mutationFn: () => StudentsService.importExcel(academicYearId!, { file: file!, status, classroomId, mapping }),
    onSuccess: (response: Partial<ImportResult>) =>
      setResult({
        successCount: response.successCount ?? 0,
        errorCount: response.errorCount ?? 0,
        errors: response.errors ?? [],
        pendingRudeCount: response.pendingRudeCount ?? 0,
      }),
    onError: (error: ApiError) => toast.error(apiErrorMessage(error, 'Ocurrió un error al procesar el archivo Excel')),
  })

  const clearFile = () => {
    setFile(null)
    setMapping({})
    setReview(null)
  }

  const chooseFile = (next: File) => {
    const ext = next.name.split('.').pop()?.toLowerCase() ?? ''
    if (!(IMPORT_EXTENSIONS as readonly string[]).includes(ext)) {
      return void toast.error('Formato no admitido. Use un archivo Excel (.xlsx o .xls).')
    }
    if (next.size > IMPORT_MAX_BYTES) return void toast.error('El archivo supera los 5 MB permitidos.')
    clearFile()
    setFile(next)
  }

  /** Revisa el archivo. Sin `m`, la API sugiere la relación de columnas. */
  const check = async (m?: ColumnMapping): Promise<boolean> => {
    if (!academicYearId) {
      toast.error('No hay una gestión activa en la que importar.')
      return false
    }
    if (!file) return false
    if (m && review?.key === keyOf(m)) return true
    try {
      const data = await previewMutation.mutateAsync({ file, status, classroomId, mapping: m })
      setMapping(data.mapping)
      setReview({ key: keyOf(data.mapping), data })
      return true
    } catch {
      return false
    }
  }

  return {
    file,
    chooseFile,
    clearFile,
    mapping,
    setColumn: (field: string, header: string) =>
      setMapping((current) => {
        const next = Object.fromEntries(Object.entries(current).filter(([key]) => key !== field))
        return header ? { ...next, [field]: header } : next
      }),
    /** Lee los encabezados y propone la relación (una vez por archivo). */
    readColumns: () => (review ? Promise.resolve(true) : check()),
    /** Revisa fila por fila con la relación elegida. */
    checkRows: () => check(mapping),
    preview: review?.data ?? null,
    isChecking: previewMutation.isPending,
    runImport: () => importMutation.mutate(),
    isImporting: importMutation.isPending,
    result,
    reset: () => {
      clearFile()
      setResult(null)
    },
  }
}

export type StudentImport = ReturnType<typeof useStudentImport>
