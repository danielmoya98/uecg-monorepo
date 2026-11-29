import { useQuery } from '@tanstack/react-query'
import { Award } from 'lucide-react'
import { DrawerShell, DrawerBody } from '@/shared/ui/drawer-shell'
import { api } from '@/shared/api/client'
import { Spinner, Badge, type BadgeTone } from '@/shared/ui'

interface AnnualSubject {
  subjectId: string
  subjectName: string
  t1: number | null
  t2: number | null
  t3: number | null
  annualAverage: number | null
  needsDecemberExam: boolean
  decemberScore: number | null
  finalScore: number | null
  isApproved: boolean | null
}

interface AnnualReport {
  academicYear: number
  classroom: string
  promotionStatus: string | null
  promotionNotes: string | null
  overallAverage: number | null
  subjects: AnnualSubject[]
}

interface Props {
  isOpen: boolean
  onClose: () => void
  /** Fila de la tabla de estudiantes (inscripción). */
  enrollment: { studentId?: string; studentName?: string; student?: { id?: string; fullName?: string } } | null
}

const PROMOTION: Record<string, { label: string; tone: BadgeTone }> = {
  PROMOVIDO: { label: 'Promovido', tone: 'success' },
  EGRESADO: { label: 'Egresado', tone: 'success' },
  RETENIDO: { label: 'Retenido', tone: 'danger' },
  RETIRADO: { label: 'Retirado', tone: 'neutral' },
  ABANDONO: { label: 'Abandono', tone: 'neutral' },
  PENDING: { label: 'Pendiente de cierre', tone: 'warning' },
}

/** Boletín anual (cierre de gestión) de un estudiante: promedios finales y dictamen. */
export default function AnnualReportDrawer({ isOpen, onClose, enrollment }: Props) {
  const studentId = enrollment?.studentId || enrollment?.student?.id
  const studentName = enrollment?.studentName || enrollment?.student?.fullName || 'Estudiante'

  const q = useQuery({
    queryKey: ['annual-report', studentId],
    enabled: isOpen && !!studentId,
    queryFn: async (): Promise<AnnualReport> => {
      const res = await api.get(`/annual-closure/student-report/${studentId}`)
      return (res.data?.data ?? res.data) as AnnualReport
    },
  })

  const r = q.data
  const promo = PROMOTION[r?.promotionStatus ?? 'PENDING'] ?? PROMOTION.PENDING
  const pending = !!r && r.subjects.length === 0
  const cell = (v: number | null) => (v === null || v === undefined ? '—' : v)

  return (
    <DrawerShell
      isOpen={isOpen}
      onClose={onClose}
      title="Boletín anual"
      kicker={studentName}
      icon={<Award className="w-5 h-5 text-white" />}
      maxWidth="max-w-2xl"
    >
      <DrawerBody>
        {q.isLoading ? (
          <div className="py-16 flex justify-center text-uecg-gray" role="status" aria-label="Cargando boletín anual">
            <Spinner size="lg" />
          </div>
        ) : q.isError ? (
          <p className="text-sm text-red-700">
            {(q.error as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error?.message ||
              'No se pudo cargar el boletín anual.'}
          </p>
        ) : r ? (
          <div className="flex flex-col gap-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-micro font-black uppercase tracking-widest text-uecg-gray">Gestión {r.academicYear}</p>
                <p className="text-sm font-black text-uecg-dark">{r.classroom}</p>
              </div>
              <Badge tone={promo.tone} size="md">{promo.label}</Badge>
            </div>

            {pending ? (
              <p className="text-xs text-uecg-gray border border-dashed border-uecg-line p-4">
                El boletín anual se genera con el cierre de la gestión (Cierre anual › Calcular promedios). Hasta entonces,
                las notas se consultan por trimestre.
              </p>
            ) : (
              <>
                <div className="grid grid-cols-3 gap-3">
                  <Metric label="Promedio final" value={cell(r.overallAverage)} />
                  <Metric label="Aprobadas" value={`${r.subjects.filter((s) => s.isApproved).length}/${r.subjects.length}`} />
                  <Metric label="2da instancia" value={r.subjects.filter((s) => s.needsDecemberExam).length} />
                </div>
                {r.promotionNotes && <p className="text-xs text-uecg-dark bg-gray-50 border border-uecg-line p-3">{r.promotionNotes}</p>}
                <div className="swiss-cards overflow-x-auto border border-uecg-line">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-gray-50 border-b border-uecg-line text-micro font-black uppercase tracking-wider text-uecg-gray">
                      <tr>
                        <th className="py-2.5 px-3">Materia</th>
                        <th className="py-2.5 px-3 text-center">T1</th>
                        <th className="py-2.5 px-3 text-center">T2</th>
                        <th className="py-2.5 px-3 text-center">T3</th>
                        <th className="py-2.5 px-3 text-center">2da inst.</th>
                        <th className="py-2.5 px-3 text-center">Final</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-uecg-line">
                      {r.subjects.map((s) => (
                        <tr key={s.subjectId} className={s.isApproved === false ? 'bg-red-50/60' : ''}>
                          <td className="py-2.5 px-3 font-bold text-uecg-dark">{s.subjectName}</td>
                          <td className="py-2.5 px-3 text-center font-mono">{cell(s.t1)}</td>
                          <td className="py-2.5 px-3 text-center font-mono">{cell(s.t2)}</td>
                          <td className="py-2.5 px-3 text-center font-mono">{cell(s.t3)}</td>
                          <td className="py-2.5 px-3 text-center font-mono">{s.needsDecemberExam ? cell(s.decemberScore) : '—'}</td>
                          <td className={`py-2.5 px-3 text-center font-black ${s.isApproved === false ? 'text-red-700' : 'text-uecg-blue'}`}>
                            {cell(s.finalScore ?? s.annualAverage)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        ) : null}
      </DrawerBody>
    </DrawerShell>
  )
}

function Metric({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="border border-uecg-line p-3">
      <span className="block text-micro font-black uppercase tracking-widest text-uecg-gray">{label}</span>
      <span className="block text-xl font-black text-uecg-dark mt-1">{value}</span>
    </div>
  )
}
