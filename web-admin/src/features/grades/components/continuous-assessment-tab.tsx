import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Copy, Plus, CheckCheck, Trash2, Edit3, AlertCircle, FileSpreadsheet, CalendarClock, Megaphone, ClipboardCheck } from 'lucide-react'
import { toast } from 'sonner'
import { GradesService } from '../api/grades.service'
import { CopyItemsDrawer } from './copy-items-drawer'
import { CreateContinuousItemDrawer } from './create-continuous-item-drawer'
import { RecordContinuousScoresModal } from './record-continuous-scores-modal'
import type { AssessmentDimension, ContinuousAssessmentItem, ContinuousSummaryResponse } from '../types/grades.types'
import { Spinner, confirm, Button } from '@/shared/ui'
import { statusLabel } from '../utils/continuous-status'

import type { ApiError } from '@/shared/api/api-error'
import { apiErrorMessage } from '@/shared/api/api-error'
import { Tooltip } from '@/shared/ui/tooltip'
import { Hint } from '@/shared/ui/tooltip'
import { GRADE_TERMS } from '@/shared/constants/glossary'

interface ContinuousAssessmentTabProps {
  teacherAssignmentId: string
  trimesterId: string
  isEditable: boolean
}

/** Fecha @db.Date (medianoche UTC) → "jue 3 dic" sin desfase de zona horaria. */
const formatDay = (iso: string) =>
  new Date(iso).toLocaleDateString('es-BO', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })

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
}: ContinuousAssessmentTabProps) => {
  const queryClient = useQueryClient()
  const [selectedDimension, setSelectedDimension] = useState<AssessmentDimension | 'TODAS'>('TODAS')
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [isCopyOpen, setIsCopyOpen] = useState(false)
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
      queryClient.invalidateQueries({ queryKey: ['grades', teacherAssignmentId, trimesterId] })
    },
    onError: (err: ApiError) => {
      toast.error(apiErrorMessage(err, 'Error al eliminar actividad'))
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

      <CopyItemsDrawer
        isOpen={isCopyOpen}
        onClose={() => setIsCopyOpen(false)}
        teacherAssignmentId={teacherAssignmentId}
        trimesterId={trimesterId}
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
        <div className="flex flex-wrap items-center gap-2">
          {isEditable && items.length > 0 && (
            <Button variant="secondary" onClick={() => setIsCopyOpen(true)}>
              <Copy className="w-4 h-4" aria-hidden="true" />
              Copiar a otro curso
            </Button>
          )}
          {isEditable && (
            <Button variant="secondary"
              onClick={() => setIsCreateOpen(true)}
            >
              <Plus className="w-4 h-4" />
              Nueva Actividad
            </Button>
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
              Use "+ Nueva Actividad" para registrar tareas, prácticas o valoraciones en clase.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {items.map((item) => {
              const dimConf = DIMENSION_STYLES[item.dimension]
              const c = item.statusCounts
              const isActivity = item.kind === 'ACTIVITY'

              return (
                <div
                  key={item.id}
                  className="bg-white border border-uecg-line p-4 flex flex-col justify-between hover:border-uecg-dark transition-all shadow-sm"
                >
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <span className={`text-micro font-black uppercase px-2 py-0.5 border ${dimConf.badge}`}>
                          {dimConf.label}
                        </span>
                        <span className="text-micro font-black uppercase px-2 py-0.5 border border-uecg-line text-uecg-gray inline-flex items-center gap-1">
                          {isActivity ? <Megaphone className="w-3 h-3" /> : <ClipboardCheck className="w-3 h-3" />}
                          {isActivity ? 'Con entrega' : 'Valoración'}
                        </span>
                      </div>
                      <span className="text-micro tabular-nums text-gray-500">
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

                    <span className="text-micro text-gray-500 font-medium inline-flex items-center gap-1">
                      <CalendarClock className="w-3 h-3" />
                      {item.dueDate
                        ? `Entrega: ${formatDay(item.dueDate)}`
                        : `Fecha: ${formatDay(item.activityDate)}`}
                    </span>
                  </div>

                  <div className="flex items-center justify-between pt-3 mt-3 border-t border-gray-100">
                    <span className="text-micro font-bold flex flex-wrap gap-x-2 gap-y-0.5 tabular-nums">
                      {c ? (
                        <>
                          <span className="text-emerald-700">{c.DELIVERED} {statusLabel('DELIVERED', item.kind).toLowerCase()}</span>
                          {c.NOT_DELIVERED > 0 && (
                            <span className="text-red-600">{c.NOT_DELIVERED} {statusLabel('NOT_DELIVERED', item.kind).toLowerCase()}</span>
                          )}
                          {c.EXEMPT > 0 && <span className="text-gray-500">{c.EXEMPT} exento</span>}
                          {c.PENDING > 0 && <span className="text-amber-700">{c.PENDING} pendiente</span>}
                        </>
                      ) : (
                        <span className="text-amber-700">Sin registrar</span>
                      )}
                    </span>

                    <div className="flex items-center gap-1.5">
                      {isEditable && (
                        <Tooltip content={"Eliminar actividad"}>
                          <button
                            type="button"
                            onClick={async () => {
                              const ok = await confirm({
                                title: `¿Eliminar la actividad «${item.title}»?`,
                                consequences: ['Se borran las notas registradas en esa actividad.', 'La planilla se recalcula.'],
                                confirmLabel: 'Eliminar actividad',
                                tone: 'danger',
                              })
                              if (ok) deleteMutation.mutate(item.id)
                            }}
                            className="p-1.5 text-gray-400 hover:text-red-600 transition-colors"
                            aria-label={`Eliminar actividad ${item.title}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </Tooltip>
                      )}
                      <Button variant="dark" size="sm"
                        onClick={() => setSelectedItemForGrading(item)}
                      >
                        <Edit3 className="w-3 h-3" />
                        {isEditable ? (isActivity ? 'Registrar entregas' : 'Calificar') : 'Ver registro'}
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
                Se recalcula solo al registrar entregas. No entregó = 0; exentos y pendientes no cuentan.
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
                  <th className="p-2.5 text-center border-r border-white/20 w-20"><Hint content={GRADE_TERMS.SER}>SER (/10)</Hint></th>
                  <th className="p-2.5 text-center border-r border-white/20 w-20"><Hint content={GRADE_TERMS.SABER}>SABER (/45)</Hint></th>
                  <th className="p-2.5 text-center border-r border-white/20 w-20"><Hint content={GRADE_TERMS.HACER}>HACER (/40)</Hint></th>
                  <th className="p-2.5 text-center border-r border-white/20 w-20"><Hint content={GRADE_TERMS.AUTO}>AUTO (/5)</Hint></th>
                  <th className="p-2.5 text-center border-r border-white/20 w-24 bg-blue-700"><Hint content={GRADE_TERMS.TOTAL}>TOTAL (/100)</Hint></th>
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
                          <CheckCheck className="w-3.5 h-3.5" /> En planilla
                        </span>
                      ) : (
                        <Tooltip content={"Nota bloqueada o aún sin actividades evaluadas"}>
                          <span className="text-micro font-bold text-gray-400" tabIndex={0}>
                            Sin aplicar
                          </span>
                        </Tooltip>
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
