import { BatchSkip, collectBatch, fileDay } from '@/shared/lib/batch'
import type { StudentRow } from '../types/student-row'

type Report = (done: number, total: number) => void

/** Topes por documento: más hojas vuelven lento el navegador. */
export const BULLETIN_BATCH_MAX = 60
export const CARNET_BATCH_MAX = 90

const nameOf = (s: StudentRow) => s.studentName

/** Boletines de los elegidos en un solo PDF, uno por hoja. */
export async function exportBulletinBatch(students: StudentRow[], report?: Report) {
  const { ReportsService } = await import('@/features/reports/api/reports.service')
  const rows = await collectBatch(students, nameOf, (s) => ReportsService.getIndividualBulletinData(s.id), report)

  const { pdf } = await import('@react-pdf/renderer')
  const { BolivianLibretaBatch } = await import('@/features/reports/components/BolivianLibreta')
  const blob = await pdf(<BolivianLibretaBatch items={rows.map((r) => r.result)} />).toBlob()
  return { blob, fileName: `Boletines_${rows.length}_estudiantes_${fileDay()}.pdf` }
}

/**
 * Carnets de los elegidos en hojas A4 listas para recortar. Quien ya tiene carnet vigente se
 * reimprime igual (emitir de nuevo anularía el que lleva encima); a quien no tiene se le activa.
 */
export async function exportCarnetBatch(students: StudentRow[], year: number, report?: Report) {
  const { IdentityService } = await import('@/features/identity/api/identity.service')
  const rows = await collectBatch(
    students,
    nameOf,
    async (s) => {
      const studentId = s.studentId
      if (!studentId || !s.classroomInfo) throw new BatchSkip('no tiene curso asignado')
      const current = await IdentityService.getStudentQR(studentId)
      const qr = current.isActive && current.qr ? current.qr : (await IdentityService.generateQR(studentId)).qr
      if (!qr) throw new BatchSkip('no se pudo emitir el carnet')
      return { studentId, qr, ci: current.ci ?? s.student?.ci }
    },
    report,
  )

  const { pdf } = await import('@react-pdf/renderer')
  const { StudentCarnetSheetDocument } = await import('@/features/identity/components/student-carnet-document')
  const items = rows.map(({ item: s, result }) => {
    const student = {
      id: result.studentId,
      names: s.names,
      lastNamePaterno: s.lastNamePaterno,
      lastNameMaterno: s.lastNameMaterno,
      ci: result.ci,
      rudeCode: s.student?.rudeCode,
    }
    const { id = '', grade = '', section = '', shift = '', level = '' } = s.classroomInfo ?? {}
    return {
      student,
      qrBase64: result.qr,
      enrollment: {
        id: s.id,
        student,
        classroom: { id, grade, section, shift, level },
        academicYear: { id: '', year, status: 'ACTIVE' as const },
      },
    }
  })
  const blob = await pdf(<StudentCarnetSheetDocument items={items} />).toBlob()
  return { blob, fileName: `Carnets_${items.length}_estudiantes_${fileDay()}.pdf` }
}
