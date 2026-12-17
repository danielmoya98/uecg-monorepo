import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { BellRing, CheckCheck, Save } from 'lucide-react'
import { toast } from 'sonner'
import { DrawerShell, DrawerBody, DrawerActions } from '@/shared/ui/drawer-shell'
import { GradesService } from '../api/grades.service'
import type {
  ContinuousAssessmentItem,
  ContinuousAssessmentScore,
  ContinuousScoreStatus,
  RecordContinuousScoresPayload,
} from '../types/grades.types'
import { Spinner, Button } from '@/shared/ui'
import type { ApiError } from '@/shared/api/api-error'
import { useResetOnChange } from '@/shared/hooks/use-reset-on-change'
import { statusLabel } from '../utils/continuous-status'
import { apiErrorMessage } from '@/shared/api/api-error'

interface RecordContinuousScoresModalProps {
  isOpen: boolean
  onClose: () => void
  item: ContinuousAssessmentItem | null
  teacherAssignmentId: string
  trimesterId: string
  isEditable: boolean
}

interface ScoreDraft {
  status: ContinuousScoreStatus
  score: string
  feedback: string
}

const STATUS_ORDER: ContinuousScoreStatus[] = ['DELIVERED', 'NOT_DELIVERED', 'EXEMPT', 'PENDING']

const STATUS_STYLE: Record<ContinuousScoreStatus, string> = {
  DELIVERED: 'bg-emerald-600 text-white border-emerald-600',
  NOT_DELIVERED: 'bg-red-600 text-white border-red-600',
  EXEMPT: 'bg-gray-600 text-white border-gray-600',
  PENDING: 'bg-amber-100 text-amber-800 border-amber-300',
}

const sameDraft = (a: ScoreDraft | undefined, b: ScoreDraft) =>
  !!a && a.status === b.status && a.score === b.score && a.feedback === b.feedback

export const RecordContinuousScoresModal = ({
  isOpen,
  onClose,
  item,
  teacherAssignmentId,
  trimesterId,
  isEditable,
}: RecordContinuousScoresModalProps) => {
  const queryClient = useQueryClient()
  const [drafts, setDrafts] = useState<Record<string, ScoreDraft>>({})
  const [initial, setInitial] = useState<Record<string, ScoreDraft>>({})

  const { data: scoresData = [], isLoading } = useQuery<ContinuousAssessmentScore[]>({
    queryKey: ['continuous-scores', item?.id],
    queryFn: () => (item ? GradesService.getItemScores(item) : Promise.resolve([])),
    enabled: isOpen && !!item?.id,
  })

  useResetOnChange([scoresData], () => {
    if (scoresData.length > 0) {
      const next: Record<string, ScoreDraft> = {}
      scoresData.forEach((s) => {
        next[s.enrollmentId] = {
          status: s.status,
          score: s.status === 'DELIVERED' && s.score !== null ? s.score.toString() : '',
          feedback: s.feedback || '',
        }
      })
      setDrafts(next)
      setInitial(next)
    }
  }, { immediate: true })

  const saveMutation = useMutation({
    mutationFn: (payload: RecordContinuousScoresPayload) => {
      if (!item) throw new Error('No hay actividad seleccionada')
      return GradesService.recordItemScores(item.id, payload)
    },
    onSuccess: () => {
      toast.success('Registro guardado', { description: 'La planilla trimestral se recalculó.' })
      queryClient.invalidateQueries({ queryKey: ['continuous-scores', item?.id] })
      queryClient.invalidateQueries({ queryKey: ['continuous-items', teacherAssignmentId, trimesterId] })
      queryClient.invalidateQueries({ queryKey: ['continuous-summary', teacherAssignmentId, trimesterId] })
      queryClient.invalidateQueries({ queryKey: ['grades', teacherAssignmentId, trimesterId] })
      onClose()
    },
    onError: (err: ApiError) => {
      toast.error(apiErrorMessage(err, 'Error al guardar el registro'))
    },
  })

  if (!item) return null
  const isActivity = item.kind === 'ACTIVITY'

  const patch = (enrollmentId: string, change: Partial<ScoreDraft>) => {
    if (!isEditable) return
    setDrafts((prev) => ({ ...prev, [enrollmentId]: { ...prev[enrollmentId], ...change } }))
  }

  const setStatus = (enrollmentId: string, status: ContinuousScoreStatus) =>
    patch(enrollmentId, status === 'DELIVERED' ? { status } : { status, score: '' })

  const handleScoreChange = (enrollmentId: string, value: string) => {
    if (value === '') return patch(enrollmentId, { score: '' })
    const num = Number(value)
    if (!isNaN(num) && num >= 0 && num <= item.maxScore) {
      // Escribir una nota marca al estudiante como "Entregó".
      patch(enrollmentId, { score: num.toString(), status: 'DELIVERED' })
    }
  }

  const markPendingAsDelivered = () => {
    if (!isEditable) return
    setDrafts((prev) =>
      Object.fromEntries(
        Object.entries(prev).map(([id, d]) => [id, d.status === 'PENDING' ? { ...d, status: 'DELIVERED' } : d]),
      ),
    )
  }

  const changed = Object.entries(drafts).filter(([id, d]) => !sameDraft(initial[id], d))
  const missingScore = changed.filter(([, d]) => d.status === 'DELIVERED' && d.score === '')
  const newNotDelivered = changed.filter(
    ([id, d]) => d.status === 'NOT_DELIVERED' && initial[id]?.status !== 'NOT_DELIVERED',
  ).length

  const handleSave = () => {
    if (missingScore.length > 0) {
      toast.error(`Falta la nota de ${missingScore.length} estudiante(s) marcados como "${statusLabel('DELIVERED', item.kind)}".`)
      return
    }
    if (changed.length === 0) {
      onClose()
      return
    }
    saveMutation.mutate({
      scores: changed.map(([enrollmentId, d]) => ({
        enrollmentId,
        status: d.status,
        score: d.status === 'DELIVERED' ? Number(d.score) : null,
        feedback: d.feedback.trim() || undefined,
      })),
    })
  }

  const counts = STATUS_ORDER.reduce(
    (acc, st) => ({ ...acc, [st]: Object.values(drafts).filter((d) => d.status === st).length }),
    {} as Record<ContinuousScoreStatus, number>,
  )
  const delivered = Object.values(drafts)
    .filter((d) => d.status === 'DELIVERED' && d.score !== '')
    .map((d) => Number(d.score))
  const average = delivered.length > 0 ? (delivered.reduce((a, b) => a + b, 0) / delivered.length).toFixed(1) : '-'

  return (
    <DrawerShell
      isOpen={isOpen}
      onClose={onClose}
      title={item.title}
      kicker={isActivity ? 'REGISTRO DE ENTREGAS' : 'VALORACIÓN EN CLASE'}
      maxWidth="max-w-[860px]"
    >
      <DrawerBody>
        <div className="flex flex-col gap-5">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 bg-gray-50 border border-uecg-line p-3">
            {STATUS_ORDER.map((st) => (
              <div key={st}>
                <span className="text-micro font-black uppercase tracking-widest text-uecg-gray block">
                  {statusLabel(st, item.kind)}
                </span>
                <span className="text-sm font-black text-uecg-dark tabular-nums">{counts[st] ?? 0}</span>
              </div>
            ))}
            <div>
              <span className="text-micro font-black uppercase tracking-widest text-uecg-gray block">Promedio</span>
              <span className="text-sm font-black text-uecg-blue tabular-nums">
                {average} <span className="text-micro text-gray-400">/ {item.maxScore}</span>
              </span>
            </div>
          </div>

          <p className="text-caption text-uecg-gray">
            <strong>{statusLabel('NOT_DELIVERED', item.kind)}</strong> cuenta como 0 en la nota.{' '}
            <strong>Exento</strong> no entra al promedio. <strong>Pendiente</strong> todavía no cuenta.
          </p>

          {isEditable && counts.PENDING > 0 && (
            <div className="flex justify-end">
              <Button variant="secondary" size="sm" onClick={markPendingAsDelivered}>
                <CheckCheck className="w-4 h-4" />
                Marcar pendientes como “{statusLabel('DELIVERED', item.kind)}”
              </Button>
            </div>
          )}

          <div className="border border-uecg-line overflow-hidden">
            {isLoading ? (
              <div className="flex items-center justify-center p-12 text-gray-400">
                <Spinner size="lg" className="mr-2" />
                <span className="text-xs uppercase font-bold tracking-wider">Cargando lista de estudiantes...</span>
              </div>
            ) : scoresData.length === 0 ? (
              <div className="p-8 text-center text-xs text-gray-500 uppercase font-bold">
                No hay estudiantes inscritos en esta materia.
              </div>
            ) : (
              <div className="overflow-x-auto max-h-[calc(100vh-380px)] custom-scrollbar">
                <table className="w-full text-left border-collapse min-w-[680px]">
                  <thead className="sticky top-0 bg-uecg-dark text-white text-micro font-black uppercase tracking-widest z-10">
                    <tr>
                      <th className="p-2.5 border-r border-white/20">Estudiante</th>
                      <th className="p-2.5 text-center border-r border-white/20">Estado</th>
                      <th className="p-2.5 text-center border-r border-white/20 w-24">Nota (/{item.maxScore})</th>
                      <th className="p-2.5">Observaciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {scoresData.map((s, idx) => {
                      const student = s.enrollment.student
                      const studentName = `${student.lastNamePaterno} ${student.lastNameMaterno} ${student.names}`.trim()
                      const draft = drafts[s.enrollmentId] || { status: 'PENDING', score: '', feedback: '' }
                      const isDelivered = draft.status === 'DELIVERED'

                      return (
                        <tr
                          key={s.enrollmentId}
                          className={`border-b border-uecg-line ${idx % 2 === 0 ? 'bg-white' : 'bg-gray-50/40'} hover:bg-blue-50/30`}
                        >
                          <td className="p-2.5 text-xs font-black uppercase text-uecg-dark">{studentName}</td>
                          <td className="p-1.5 border-l border-uecg-line">
                            <div role="radiogroup" aria-label={`Estado de ${studentName}`} className="flex gap-1 justify-center">
                              {STATUS_ORDER.map((st) => {
                                const active = draft.status === st
                                return (
                                  <button
                                    key={st}
                                    type="button"
                                    role="radio"
                                    aria-checked={active}
                                    disabled={!isEditable}
                                    onClick={() => setStatus(s.enrollmentId, st)}
                                    className={`px-2 h-7 text-[10px] font-black uppercase tracking-wider border transition-colors disabled:cursor-not-allowed ${
                                      active ? STATUS_STYLE[st] : 'bg-white text-uecg-gray border-uecg-line hover:border-uecg-dark'
                                    }`}
                                  >
                                    {statusLabel(st, item.kind)}
                                  </button>
                                )
                              })}
                            </div>
                          </td>
                          <td className="p-1 border-l border-uecg-line text-center">
                            {draft.status === 'NOT_DELIVERED' ? (
                              <span className="text-xs font-black text-red-600 tabular-nums">0</span>
                            ) : (
                              <input
                                type="number"
                                min="0"
                                max={item.maxScore}
                                aria-label={`Nota de ${studentName}`}
                                disabled={!isEditable || draft.status === 'EXEMPT'}
                                value={draft.score}
                                placeholder="-"
                                onChange={(e) => handleScoreChange(s.enrollmentId, e.target.value)}
                                className={`w-16 h-8 text-center text-xs font-black tabular-nums border focus:outline-none ${
                                  isDelivered && draft.score === ''
                                    ? 'border-red-400'
                                    : draft.status === 'EXEMPT'
                                      ? 'bg-gray-100 text-gray-400 border-gray-200 cursor-not-allowed'
                                      : 'border-uecg-line focus:border-uecg-dark focus:ring-1 focus:ring-uecg-dark'
                                }`}
                              />
                            )}
                          </td>
                          <td className="p-1 border-l border-uecg-line">
                            <input
                              type="text"
                              disabled={!isEditable}
                              value={draft.feedback}
                              placeholder="Opcional..."
                              onChange={(e) => patch(s.enrollmentId, { feedback: e.target.value })}
                              className="w-full h-8 px-2 text-xs text-gray-700 bg-transparent border-none focus:outline-none focus:bg-white"
                            />
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {isActivity && newNotDelivered > 0 && (
            <div className="flex gap-2 items-start border border-amber-200 bg-amber-50 p-3">
              <BellRing className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <p className="text-caption text-amber-800">
                Al guardar se avisará a los tutores de {newNotDelivered} estudiante(s) que no entregaron.
              </p>
            </div>
          )}

          <DrawerActions className="flex justify-between items-center">
            <Button variant="secondary" onClick={onClose}>
              Cerrar
            </Button>
            {isEditable && (
              <Button variant="dark" onClick={handleSave} disabled={saveMutation.isPending}>
                {saveMutation.isPending ? <Spinner size="md" label="" /> : <Save className="w-4 h-4" />}
                Guardar registro{changed.length > 0 ? ` (${changed.length})` : ''}
              </Button>
            )}
          </DrawerActions>
        </div>
      </DrawerBody>
    </DrawerShell>
  )
}
