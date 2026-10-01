import { useState, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Loader2, Save } from 'lucide-react'
import { toast } from 'sonner'
import { DrawerShell } from '@/shared/ui/drawer-shell'
import { GradesService } from '../api/grades.service'
import type { ContinuousAssessmentItem, ContinuousAssessmentScore } from '../types/grades.types'

interface RecordContinuousScoresModalProps {
  isOpen: boolean
  onClose: () => void
  item: ContinuousAssessmentItem | null
  teacherAssignmentId: string
  trimesterId: string
  isEditable: boolean
}

interface ScoreDraft {
  score: string
  isExempt: boolean
  feedback: string
}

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

  // 1. Query: Get scores for this item
  const { data: scoresData = [], isLoading } = useQuery<ContinuousAssessmentScore[]>({
    queryKey: ['continuous-scores', item?.id],
    queryFn: () => (item ? GradesService.getItemScores(item.id) : Promise.resolve([])),
    enabled: isOpen && !!item?.id,
  })

  // Initialize drafts when scores load
  useEffect(() => {
    if (scoresData.length > 0) {
      const initialDrafts: Record<string, ScoreDraft> = {}
      scoresData.forEach((s) => {
        initialDrafts[s.enrollmentId] = {
          score: s.score !== null && s.score !== undefined ? s.score.toString() : '',
          isExempt: !!s.isExempt,
          feedback: s.feedback || '',
        }
      })
      setDrafts(initialDrafts)
    }
  }, [scoresData])

  // 2. Mutation: Save scores
  const saveMutation = useMutation({
    mutationFn: (payload: { scores: Array<{ enrollmentId: string; score?: number | null; isExempt?: boolean; feedback?: string }> }) => {
      if (!item) throw new Error('No hay actividad seleccionada')
      return GradesService.recordItemScores(item.id, payload)
    },
    onSuccess: () => {
      toast.success('Calificaciones guardadas exitosamente')
      queryClient.invalidateQueries({ queryKey: ['continuous-scores', item?.id] })
      queryClient.invalidateQueries({ queryKey: ['continuous-items', teacherAssignmentId, trimesterId] })
      queryClient.invalidateQueries({ queryKey: ['continuous-summary', teacherAssignmentId, trimesterId] })
      onClose()
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.message || 'Error al registrar calificaciones')
    },
  })

  if (!item) return null

  const handleScoreChange = (enrollmentId: string, value: string) => {
    if (!isEditable) return
    if (value === '') {
      setDrafts((prev) => ({
        ...prev,
        [enrollmentId]: { ...prev[enrollmentId], score: '' },
      }))
      return
    }
    const num = Number(value)
    if (!isNaN(num) && num >= 0 && num <= item.maxScore) {
      setDrafts((prev) => ({
        ...prev,
        [enrollmentId]: { ...prev[enrollmentId], score: num.toString() },
      }))
    }
  }

  const handleExemptToggle = (enrollmentId: string) => {
    if (!isEditable) return
    setDrafts((prev) => {
      const current = prev[enrollmentId]
      return {
        ...prev,
        [enrollmentId]: {
          ...current,
          isExempt: !current?.isExempt,
          score: !current?.isExempt ? '' : current.score,
        },
      }
    })
  }

  const handleFeedbackChange = (enrollmentId: string, feedback: string) => {
    if (!isEditable) return
    setDrafts((prev) => ({
      ...prev,
      [enrollmentId]: { ...prev[enrollmentId], feedback },
    }))
  }

  const handleSave = () => {
    const scoresPayload = Object.entries(drafts).map(([enrollmentId, draft]) => ({
      enrollmentId,
      score: draft.isExempt || draft.score === '' ? null : Number(draft.score),
      isExempt: draft.isExempt,
      feedback: draft.feedback.trim() || undefined,
    }))

    saveMutation.mutate({ scores: scoresPayload })
  }

  // Quick stats
  const validScores = Object.values(drafts)
    .filter((d) => !d.isExempt && d.score !== '')
    .map((d) => Number(d.score))
  const average = validScores.length > 0 ? (validScores.reduce((a, b) => a + b, 0) / validScores.length).toFixed(1) : '-'
  const maxRegistered = validScores.length > 0 ? Math.max(...validScores) : '-'

  return (
    <DrawerShell
      isOpen={isOpen}
      onClose={onClose}
      title={`Calificar: ${item.title}`}
      kicker="EVALUACIÓN CONTINUA"
    >
      <div className="flex flex-col gap-5">
        {/* Statistics Bar */}
        <div className="grid grid-cols-3 gap-3 bg-gray-50 border border-uecg-line p-3">
          <div>
            <span className="text-[9px] font-black uppercase tracking-widest text-uecg-gray block">
              Alumnos con Nota
            </span>
            <span className="text-sm font-black text-uecg-dark">
              {validScores.length} / {scoresData.length}
            </span>
          </div>
          <div>
            <span className="text-[9px] font-black uppercase tracking-widest text-uecg-gray block">
              Promedio de Aula
            </span>
            <span className="text-sm font-black text-uecg-blue">
              {average} <span className="text-[10px] text-gray-400">/ {item.maxScore}</span>
            </span>
          </div>
          <div>
            <span className="text-[9px] font-black uppercase tracking-widest text-uecg-gray block">
              Nota Máxima
            </span>
            <span className="text-sm font-black text-emerald-600">
              {maxRegistered}
            </span>
          </div>
        </div>

        {/* Scores Table */}
        <div className="border border-uecg-line overflow-hidden">
          {isLoading ? (
            <div className="flex items-center justify-center p-12 text-gray-400">
              <Loader2 className="w-6 h-6 animate-spin mr-2" />
              <span className="text-xs uppercase font-bold tracking-wider">Cargando lista de estudiantes...</span>
            </div>
          ) : scoresData.length === 0 ? (
            <div className="p-8 text-center text-xs text-gray-500 uppercase font-bold">
              No hay estudiantes inscritos en esta materia.
            </div>
          ) : (
            <div className="overflow-x-auto max-h-[calc(100vh-340px)] custom-scrollbar">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 bg-uecg-dark text-white text-[10px] font-black uppercase tracking-widest z-10">
                  <tr>
                    <th className="p-2.5 border-r border-white/20">Estudiante</th>
                    <th className="p-2.5 text-center border-r border-white/20 w-24">
                      Nota (/{item.maxScore})
                    </th>
                    <th className="p-2.5 text-center border-r border-white/20 w-20">Exento</th>
                    <th className="p-2.5 border-r border-white/20">Observaciones</th>
                  </tr>
                </thead>
                <tbody>
                  {scoresData.map((s, idx) => {
                    const student = s.enrollment.student
                    const studentName = `${student.lastNamePaterno} ${student.lastNameMaterno} ${student.names}`
                    const draft = drafts[s.enrollmentId] || { score: '', isExempt: false, feedback: '' }

                    return (
                      <tr
                        key={s.enrollmentId}
                        className={`border-b border-uecg-line transition-colors ${
                          idx % 2 === 0 ? 'bg-white' : 'bg-gray-50/40'
                        } hover:bg-blue-50/30`}
                      >
                        <td className="p-2.5 text-xs font-black uppercase text-uecg-dark">
                          {studentName}
                        </td>
                        <td className="p-1 border-l border-uecg-line text-center">
                          <input
                            type="number"
                            min="0"
                            max={item.maxScore}
                            disabled={!isEditable || draft.isExempt}
                            value={draft.score}
                            placeholder="-"
                            onChange={(e) => handleScoreChange(s.enrollmentId, e.target.value)}
                            className={`w-16 h-8 text-center text-xs font-black tabular-nums border focus:outline-none transition-all ${
                              draft.isExempt
                                ? 'bg-gray-100 text-gray-400 border-gray-200 cursor-not-allowed'
                                : 'border-uecg-line focus:border-uecg-dark focus:ring-1 focus:ring-uecg-dark'
                            }`}
                          />
                        </td>
                        <td className="p-1 border-l border-uecg-line text-center">
                          <input
                            type="checkbox"
                            checked={draft.isExempt}
                            disabled={!isEditable}
                            onChange={() => handleExemptToggle(s.enrollmentId)}
                            className="w-4 h-4 cursor-pointer accent-uecg-dark"
                          />
                        </td>
                        <td className="p-1 border-l border-uecg-line">
                          <input
                            type="text"
                            disabled={!isEditable}
                            value={draft.feedback}
                            placeholder="Retroalimentación opcional..."
                            onChange={(e) => handleFeedbackChange(s.enrollmentId, e.target.value)}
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

        {/* Footer Actions */}
        <div className="flex justify-between items-center pt-3 border-t border-uecg-line">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 border border-uecg-line text-xs font-black uppercase tracking-wider text-gray-600 hover:bg-gray-100"
          >
            Cerrar
          </button>
          {isEditable && (
            <button
              type="button"
              onClick={handleSave}
              disabled={saveMutation.isPending}
              className="px-6 py-2.5 bg-uecg-dark text-white text-xs font-black uppercase tracking-widest hover:bg-uecg-blue transition-all disabled:opacity-50 flex items-center gap-2 shadow-sm"
            >
              {saveMutation.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              Guardar Calificaciones
            </button>
          )}
        </div>
      </div>
    </DrawerShell>
  )
}
