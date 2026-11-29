import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, CheckCheck, Trash2, Edit3, Sparkles, AlertCircle, FileSpreadsheet } from 'lucide-react'
import { toast } from 'sonner'
import { GradesService } from '../api/grades.service'
import { CreateContinuousItemDrawer } from './create-continuous-item-drawer'
import { RecordContinuousScoresModal } from './record-continuous-scores-modal'
import type { AssessmentDimension, ContinuousAssessmentItem, ContinuousSummaryResponse } from '../types/grades.types'
import { Spinner, confirm, Button } from '@/shared/ui'
import type { ApiError } from '@/shared/api/api-error'

interface ContinuousAssessmentTabProps {
  teacherAssignmentId: string
  trimesterId: string
  isEditable: boolean
  onConsolidationSuccess?: () => void
}

const DIMENSION_STYLES: Record<AssessmentDimension, { label: string; badge: string; maxWeight: number }> = {
  SER: { label: 'SER', badge: 'bg-emerald-100 text-emerald-800 border-emerald-300', maxWeight: 10 },
  SABER: { label: 'SABER', badge: 'bg-blue-100 text-blue-800 border-blue-300', maxWeight: 45 },
  HACER: { label: 'HACER', badge: 'bg-purple-100 text-purple-800 border-purple-300', maxWeight: 40 },
  AUTOEVALUACION: { label: 'AUTOEVALUACIÓN', badge: 'bg-amber-100 text-amber-800 border-amber-300', maxWeight: 5 },
}

export const ContinuousAssessmentTab = ({
  teacherAssignmentId,
  trimesterId,
  isEditable,
  onConsolidationSuccess,
}: ContinuousAssessmentTabProps) => {
  const queryClient = useQueryClient()
  const [selectedDimension, setSelectedDimension] = useState<AssessmentDimension | 'TODAS'>('TODAS')
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [selectedItemForGrading, setSelectedItemForGrading] = useState<ContinuousAssessmentItem | null>(null)

  // 1. Query: Continuous items
  const { data: items = [], isLoading: isItemsLoading } = useQuery<ContinuousAssessmentItem[]>({
    queryKey: ['continuous-items', teacherAssignmentId, trimesterId, selectedDimension],
    queryFn: () =>
      GradesService.getContinuousItems(
        teacherAssignmentId,
        trimesterId,
        selectedDimension === 'TODAS' ? undefined : selectedDimension,
      ),
    enabled: !!teacherAssignmentId && !!trimesterId,
  })

  // 2. Query: Summary Calculations (SER /10, SABER /45, HACER /40, AUTO /5)
  const { data: summaryData } = useQuery<ContinuousSummaryResponse>({
    queryKey: ['continuous-summary', teacherAssignmentId, trimesterId],
    queryFn: () => GradesService.getContinuousSummary(teacherAssignmentId, trimesterId),
    enabled: !!teacherAssignmentId && !!trimesterId,
  })

  // 3. Mutation: Delete item
  const deleteMutation = useMutation({
    mutationFn: (id: string) => GradesService.deleteContinuousItem(id),
    onSuccess: () => {
      toast.success('Actividad eliminada')
      queryClient.invalidateQueries({ queryKey: ['continuous-items', teacherAssignmentId, trimesterId] })
      queryClient.invalidateQueries({ queryKey: ['continuous-summary', teacherAssignmentId, trimesterId] })
    },
    onError: (err: ApiError) => {
      toast.error(err.response?.data?.message || 'Error al eliminar actividad')
    },
  })

  // 4. Mutation: 1-Click Sync to official trimester Grade sheet
  const syncMutation = useMutation({
    mutationFn: () => GradesService.syncContinuousToTrimester(teacherAssignmentId, trimesterId),
    onSuccess: (data) => {
      toast.success('¡Planilla Trimestral Consolidada!', {
        description: `Se actualizaron las calificaciones oficiales Ley 070 para ${data.updatedCount} estudiantes.`,
      })
      queryClient.invalidateQueries({ queryKey: ['grades', teacherAssignmentId, trimesterId] })
      queryClient.invalidateQueries({ queryKey: ['continuous-summary', teacherAssignmentId, trimesterId] })
      if (onConsolidationSuccess) onConsolidationSuccess()
    },
    onError: (err: ApiError) => {
      toast.error(err.response?.data?.message || 'Error al consolidar a la planilla trimestral')
    },
  })

  const studentSummaries = summaryData?.studentSummaries || []

  return (
    <div className="flex flex-col gap-6">
      {/* Create Activity Drawer */}
      <CreateContinuousItemDrawer
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        teacherAssignmentId={teacherAssignmentId}
        trimesterId={trimesterId}
        defaultDimension={selectedDimension === 'TODAS' ? 'SABER' : selectedDimension}
      />

      {/* Grade Activity Modal */}
      <RecordContinuousScoresModal
        isOpen={!!selectedItemForGrading}
        onClose={() => setSelectedItemForGrading(null)}
        item={selectedItemForGrading}
        teacherAssignmentId={teacherAssignmentId}
        trimesterId={trimesterId}
        isEditable={isEditable}
      />

      {/* Action Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-uecg-line p-4">
        {/* Dimension Filter Tabs */}
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedDimension('TODAS')}
            className={`px-3 py-1.5 text-xs font-black uppercase tracking-wider transition-all border ${
              selectedDimension === 'TODAS'
                ? 'bg-uecg-dark text-white border-uecg-dark'
                : 'bg-gray-50 text-gray-600 border-uecg-line hover:bg-gray-100'
            }`}
          >
            Todas ({items.length})
          </button>
          {(Object.keys(DIMENSION_STYLES) as AssessmentDimension[]).map((dim) => {
            const conf = DIMENSION_STYLES[dim]
            const count = summaryData?.itemsCount?.[dim] ?? 0
            const isSelected = selectedDimension === dim
            return (
              <button
                type="button"
                key={dim}
                onClick={() => setSelectedDimension(dim)}
                className={`px-3 py-1.5 text-xs font-black uppercase tracking-wider transition-all border ${
                  isSelected
                    ? `${conf.badge} ring-1 ring-current font-black`
                    : 'bg-gray-50 text-gray-600 border-uecg-line hover:bg-gray-100'
                }`}
              >
                {conf.label} ({conf.maxWeight} pts)
                {count > 0 && <span className="ml-1 opacity-70">[{count}]</span>}
              </button>
            )
          })}
        </div>

        {/* Buttons */}
        <div className="flex items-center gap-2">
          {isEditable && (
            <Button variant="secondary"
              onClick={() => setIsCreateOpen(true)}
            >
              <Plus className="w-4 h-4" />
              Nueva Actividad
            </Button>
          )}

          {isEditable && studentSummaries.length > 0 && (
            <button
              type="button"
              onClick={async () => {
                const ok = await confirm({
                  title: 'Consolidar a la planilla trimestral',
                  description:
                    'Las notas SER, SABER, HACER y AUTOEVALUACIÓN de la planilla oficial (Ley 070) se reemplazarán por el promedio exacto de las actividades.',
                  confirmLabel: 'Consolidar notas',
                })
                if (ok) syncMutation.mutate()
              }}
              disabled={syncMutation.isPending}
              className="flex items-center gap-2 px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black uppercase tracking-wider transition-all shadow-[2px_2px_0px_0px_rgba(0,0,0,0.2)] disabled:opacity-50"
            >
              {syncMutation.isPending ? (
                <Spinner size="md" label="" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              Consolidar a Planilla Trimestral
            </button>
          )}
        </div>
      </div>

      {/* Grid of Activities */}
      <div className="flex flex-col gap-3">
        <h3 className="text-xs font-black uppercase tracking-widest text-uecg-dark flex items-center gap-2">
          <span>Actividades del Cuaderno Pedagógico</span>
          <span className="text-micro text-gray-400 font-bold">({items.length} registradas)</span>
        </h3>

        {isItemsLoading ? (
          <div className="flex items-center justify-center p-12 bg-white border border-uecg-line">
            <Spinner size="lg" className="mr-2 text-gray-400" />
            <span className="text-xs font-bold text-gray-500 uppercase">Cargando actividades...</span>
          </div>
        ) : items.length === 0 ? (
          <div className="p-12 text-center bg-white border border-dashed border-gray-300">
            <FileSpreadsheet className="w-10 h-10 text-gray-300 mx-auto mb-2" />
            <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">
              No hay actividades creadas en esta dimensión
            </p>
            <p className="text-caption text-gray-400 mt-1">
              Haga clic en "+ Nueva Actividad" para registrar exámenes, prácticas o tareas.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {items.map((item) => {
              const dimConf = DIMENSION_STYLES[item.dimension]
              const scoresRecorded = item._count?.scores ?? 0

              return (
                <div
                  key={item.id}
                  className="bg-white border border-uecg-line p-4 flex flex-col justify-between hover:border-uecg-dark transition-all shadow-sm"
                >
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between">
                      <span className={`text-micro font-black uppercase px-2 py-0.5 border ${dimConf.badge}`}>
                        {dimConf.label} ({dimConf.maxWeight} pts)
                      </span>
                      <span className="text-micro font-mono text-gray-500">
                        Base: <strong className="text-uecg-dark">{item.maxScore} pts</strong>
                      </span>
                    </div>

                    <h4 className="text-sm font-black uppercase tracking-tight text-uecg-dark line-clamp-1">
                      {item.title}
                    </h4>

                    {item.description && (
                      <p className="text-caption text-gray-500 line-clamp-2 italic">
                        {item.description}
                      </p>
                    )}

                    {item.dueDate && (
                      <span className="text-micro text-gray-400 font-medium">
                        Fecha límite: {new Date(item.dueDate).toLocaleDateString('es-BO')}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between pt-3 mt-3 border-t border-gray-100">
                    <span className="text-micro font-bold text-gray-600">
                      {scoresRecorded > 0 ? (
                        <span className="text-emerald-700 font-black">
                          ✓ {scoresRecorded} notas asentadas
                        </span>
                      ) : (
                        <span className="text-amber-700">Sin calificar</span>
                      )}
                    </span>

                    <div className="flex items-center gap-1.5">
                      {isEditable && (
                        <button
                          type="button"
                          onClick={async () => {
                            const ok = await confirm({
                              title: 'Eliminar actividad',
                              description: `Se eliminará "${item.title}" y sus calificaciones registradas.`,
                              confirmLabel: 'Eliminar',
                              tone: 'danger',
                            })
                            if (ok) deleteMutation.mutate(item.id)
                          }}
                          className="p-1.5 text-gray-400 hover:text-red-600 transition-colors"
                          title="Eliminar actividad"
                          aria-label={`Eliminar actividad ${item.title}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                      <Button variant="dark" size="sm"
                        onClick={() => setSelectedItemForGrading(item)}
                      >
                        <Edit3 className="w-3 h-3" />
                        {isEditable ? 'Calificar' : 'Ver Notas'}
                      </Button>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Auto-Calculated Dimensions Summary Table */}
      {studentSummaries.length > 0 && (
        <div className="bg-white border border-uecg-line p-4 flex flex-col gap-3 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-xs font-black uppercase tracking-widest text-uecg-dark">
                Consolidado Calculado por Dimensiones (Ley 070)
              </h3>
              <p className="text-caption text-gray-500 mt-0.5">
                Cálculo automático de los promedios ponderados en base a las actividades registradas arriba.
              </p>
            </div>
            <div className="flex items-center gap-2 text-micro font-bold text-gray-600 bg-gray-50 px-3 py-1.5 border border-uecg-line">
              <AlertCircle className="w-3.5 h-3.5 text-blue-600" />
              <span>Suma oficial: SER (10) + SABER (45) + HACER (40) + AUTO (5) = 100 pts</span>
            </div>
          </div>

          <div className="swiss-cards overflow-x-auto custom-scrollbar">
            <table className="w-full text-left border-collapse min-w-[700px]">
              <thead className="bg-uecg-dark text-white text-micro font-black uppercase tracking-widest">
                <tr>
                  <th className="p-2.5 border-r border-white/20">Estudiante</th>
                  <th className="p-2.5 text-center border-r border-white/20 w-20">SER (/10)</th>
                  <th className="p-2.5 text-center border-r border-white/20 w-20">SABER (/45)</th>
                  <th className="p-2.5 text-center border-r border-white/20 w-20">HACER (/40)</th>
                  <th className="p-2.5 text-center border-r border-white/20 w-20">AUTO (/5)</th>
                  <th className="p-2.5 text-center border-r border-white/20 w-24 bg-blue-700">TOTAL (/100)</th>
                  <th className="p-2.5 text-center w-28">Estado Planilla</th>
                </tr>
              </thead>
              <tbody>
                {studentSummaries.map((summary, idx) => (
                  <tr
                    key={summary.enrollmentId}
                    className={`border-b border-uecg-line text-xs font-black uppercase tabular-nums ${
                      idx % 2 === 0 ? 'bg-white' : 'bg-gray-50/50'
                    }`}
                  >
                    <td className="p-2.5 text-uecg-dark">{summary.studentName}</td>
                    <td className="p-2 border-l border-uecg-line text-center text-emerald-700">
                      {summary.serAvg}
                    </td>
                    <td className="p-2 border-l border-uecg-line text-center text-blue-700">
                      {summary.saberAvg}
                    </td>
                    <td className="p-2 border-l border-uecg-line text-center text-purple-700">
                      {summary.hacerAvg}
                    </td>
                    <td className="p-2 border-l border-uecg-line text-center text-amber-700">
                      {summary.autoAvg}
                    </td>
                    <td
                      className={`p-2 border-l border-uecg-line text-center font-black ${
                        summary.totalCalculated < 51
                          ? 'bg-red-50 text-red-700'
                          : 'bg-blue-50 text-blue-900'
                      }`}
                    >
                      {summary.totalCalculated}
                    </td>
                    <td className="p-2 border-l border-uecg-line text-center">
                      {summary.isConsolidated ? (
                        <span className="text-micro font-black text-emerald-700 flex items-center justify-center gap-1">
                          <CheckCheck className="w-3.5 h-3.5" /> Consolidado
                        </span>
                      ) : (
                        <span className="text-micro font-bold text-gray-400">
                          Sin sincronizar
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
