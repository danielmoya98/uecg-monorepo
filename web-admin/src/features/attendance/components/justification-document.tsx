import { useQueryClient } from '@tanstack/react-query'
import { DocumentButtons } from '@/shared/ui'
import { AttendanceService } from '../api/attendance.service'

/** Certificado que adjuntó el tutor a su justificación. */
export function JustificationDocument({ id, student }: { id: string; student: string }) {
  const queryClient = useQueryClient()
  return (
    <DocumentButtons
      noun="certificado"
      student={student}
      load={() => AttendanceService.getJustificationDocument(id)}
      remove={() => AttendanceService.removeJustificationDocument(id)}
      onRemoved={() => {
        void queryClient.invalidateQueries({ queryKey: ['attendance_pending_justifications'] })
        void queryClient.invalidateQueries({ queryKey: ['attendance_student_justifications'] })
      }}
      keeps="La justificación se conserva, con su motivo y su estado."
    />
  )
}
