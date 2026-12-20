import { useQuery } from '@tanstack/react-query'
import { Badge, type BadgeTone } from '@/shared/ui/badge'
import { AttendanceService } from '../api/attendance.service'
import { justificationRange } from '../lib/justification-range'
import type { StudentJustification } from '../types/attendance.types'
import { JustificationDocument } from './justification-document'

const STATUS: Record<StudentJustification['status'], [string, BadgeTone]> = {
  PENDING: ['En revisión', 'warning'],
  APPROVED: ['Aprobada', 'success'],
  REJECTED: ['Rechazada', 'danger'],
}

/** Solicitudes ya enviadas de un estudiante: el certificado se puede consultar también después de resolverlas. */
export function StudentJustifications({ enrollmentId, student }: { enrollmentId: string; student: string }) {
  const { data = [] } = useQuery({
    queryKey: ['attendance_student_justifications', enrollmentId],
    queryFn: () => AttendanceService.getStudentJustifications(enrollmentId),
  })
  if (!data.length) return null

  return (
    <section className="p-4 sm:p-6 border-t border-uecg-line bg-uecg-card" aria-label="Justificaciones presentadas">
      <h4 className="text-micro font-black uppercase tracking-widest text-uecg-gray mb-3">Justificaciones presentadas</h4>
      <ul className="divide-y divide-uecg-line border border-uecg-line">
        {data.map((j) => {
          const [label, tone] = STATUS[j.status]
          return (
            <li key={j.id} className="p-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-caption font-bold text-uecg-blue">{justificationRange(j)}</span>
                <Badge tone={tone}>{label}</Badge>
              </div>
              <p className="mt-1 text-[12px] text-uecg-text break-words">{j.reason}</p>
              {j.documentFileId && <JustificationDocument id={j.id} student={student} />}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
