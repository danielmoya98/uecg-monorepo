import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckCircle, XCircle, Inbox, Calendar } from 'lucide-react'
import { toast } from 'sonner'
import { AttendanceService } from '../api/attendance.service'
import { Spinner, Button, SkeletonList, SelectBox, SwissBatchActionBar, confirm } from '@/shared/ui'
import { useBatchBusy, useBatchSelection } from '@/shared/hooks'
import { plural, runBatch } from '@/shared/lib/batch'
import type { ApiError } from '@/shared/api/api-error'
import { apiErrorMessage } from '@/shared/api/api-error'

// Las fechas se guardan como medianoche UTC: se formatean en UTC para no correr el día.
const fmtDate = (iso: string) => {
  const [y, m, d] = iso.slice(0, 10).split('-')
  return `${d}/${m}/${y}`
}

const studentName = (s: { names: string; lastNamePaterno?: string | null; lastNameMaterno?: string | null }) =>
  [s.lastNamePaterno, s.lastNameMaterno, s.names].filter(Boolean).join(' ')

export const GuardianJustificationRequests = () => {
  const queryClient = useQueryClient()

  const { data = [], isLoading } = useQuery({
    queryKey: ['attendance_pending_justifications'],
    queryFn: AttendanceService.getPendingJustifications,
    staleTime: 15000,
  })

  const reviewMutation = useMutation({
    mutationFn: ({ id, approve }: { id: string; approve: boolean }) =>
      AttendanceService.reviewJustification(id, approve),
    onSuccess: (_res, vars) => {
      toast.success(vars.approve ? 'Justificación aprobada.' : 'Justificación rechazada.')
      queryClient.invalidateQueries({ queryKey: ['attendance_pending_justifications'] })
      queryClient.invalidateQueries({ queryKey: ['attendance_debts'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
    onError: (error: ApiError) => {
      toast.error(apiErrorMessage(error, 'No se pudo resolver la solicitud.'))
      queryClient.invalidateQueries({ queryKey: ['attendance_pending_justifications'] })
    },
  })

  const selection = useBatchSelection(data)
  const [batchBusy, during] = useBatchBusy()

  // Avisa a cada tutor por la app: pide confirmación y no ofrece deshacer (DECISIONES_UX §2.2).
  const reviewSelected = async (approve: boolean) => {
    const rows = selection.selectedItems
    const ok = await confirm({
      title: `¿${approve ? 'Aprobar' : 'Rechazar'} ${plural(rows.length, 'justificación', 'justificaciones')}?`,
      consequences: [
        approve
          ? 'Las faltas y atrasos de esas fechas pasan a «con licencia».'
          : 'Las faltas y atrasos de esas fechas quedan como están.',
        'Se avisa a cada tutor en la app. No se puede deshacer.',
      ],
      confirmLabel: approve ? 'Aprobar' : 'Rechazar',
      tone: approve ? 'default' : 'danger',
    })
    if (!ok) return
    await during(async () => {
      const { failed } = await runBatch({
        items: rows,
        nameOf: (r) => studentName(r.enrollment.student),
        progress: approve ? 'Aprobando justificaciones' : 'Rechazando justificaciones',
        success: (n) => `${plural(n, 'justificación', 'justificaciones')} ${approve ? 'aprobada' : 'rechazada'}${n === 1 ? '' : 's'}`,
        run: (r) => AttendanceService.reviewJustification(r.id, approve),
        refresh: () =>
          [['attendance_pending_justifications'], ['attendance_debts'], ['dashboard']].forEach((queryKey) => {
            void queryClient.invalidateQueries({ queryKey })
          }),
      })
      const failedIds = failed.map((f) => f.item.id)
      selection.deselect(rows.map((r) => r.id).filter((id) => !failedIds.includes(id)))
    })
  }

  const busyId = reviewMutation.isPending ? reviewMutation.variables?.id : null

  return (
    <section className="bg-white dark:bg-uecg-card border border-uecg-line shadow-sm mb-8">
      <header className="flex items-center justify-between px-6 py-4 border-b border-uecg-line bg-gray-50 dark:bg-uecg-card">
        <h3 className="text-caption font-black uppercase tracking-widest text-uecg-dark dark:text-white flex items-center gap-2">
          {data.length > 0 && (
            <SelectBox
              label="Seleccionar todas las solicitudes"
              checked={selection.isAllSelected}
              indeterminate={selection.isIndeterminate}
              onToggle={selection.toggleSelectAll}
            />
          )}
          <Inbox className="w-4 h-4" /> Solicitudes de tutores
        </h3>
        <span className="text-micro font-black uppercase tracking-widest px-2 py-1 bg-yellow-100 text-yellow-800 border border-yellow-300">
          {isLoading ? '...' : `${data.length} pendientes`}
        </span>
      </header>

      {isLoading ? (
        <SkeletonList rows={2} className="p-4" label="Cargando solicitudes de justificación" />
      ) : data.length === 0 ? (
        <p className="p-6 text-micro text-center font-bold uppercase tracking-widest text-uecg-gray select-none">
          No hay solicitudes pendientes de los tutores.
        </p>
      ) : (
        <ul className="divide-y divide-uecg-line">
          {data.map((req) => {
            const s = req.enrollment.student
            const c = req.enrollment.classroom
            const name = studentName(s)
            const sameDay = req.startDate.slice(0, 10) === req.endDate.slice(0, 10)
            const busy = busyId === req.id
            return (
              <li key={req.id} className={`p-5 flex flex-col md:flex-row md:items-center gap-4 ${selection.isSelected(req.id) ? 'bg-blue-50/30 dark:bg-blue-950/20' : ''}`}>
                <div className="w-fit">
                  <SelectBox
                    label={`Seleccionar la solicitud de ${name}`}
                    checked={selection.isSelected(req.id)}
                    onToggle={() => selection.toggleSelect(req.id)}
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[12px] font-black uppercase tracking-wide text-uecg-dark dark:text-white truncate">
                    {name}
                  </p>
                  {c && (
                    <p className="text-micro font-bold uppercase tracking-widest text-uecg-gray">
                      {c.grade} &quot;{c.section}&quot; - {c.level}
                    </p>
                  )}
                  <p className="mt-2 text-caption font-bold text-uecg-blue flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5" />
                    {sameDay
                      ? fmtDate(req.startDate)
                      : `${fmtDate(req.startDate)} al ${fmtDate(req.endDate)}`}
                  </p>
                  <p className="mt-1 text-[12px] text-uecg-text break-words">
                    {req.reason}
                  </p>
                  <p className="mt-1 text-micro font-bold uppercase tracking-widest text-uecg-gray">
                    Enviada el {new Date(req.createdAt).toLocaleString('es-BO')}
                  </p>
                </div>
                <div className="flex gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={reviewMutation.isPending || batchBusy}
                    onClick={() => reviewMutation.mutate({ id: req.id, approve: false })}
                    className="px-4 py-3 text-micro font-black uppercase tracking-widest border border-red-200 text-red-600 bg-red-50 hover:bg-red-600 hover:text-white transition-colors disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
                  >
                    <XCircle className="w-4 h-4" /> Rechazar
                  </button>
                  <Button variant="dark" size="lg"
                    disabled={reviewMutation.isPending || batchBusy}
                    onClick={() => reviewMutation.mutate({ id: req.id, approve: true })}
                  >
                    {busy ? (
                      <Spinner size="md" label="" />
                    ) : (
                      <CheckCircle className="w-4 h-4" />
                    )}
                    Aprobar
                  </Button>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      <SwissBatchActionBar
        selectedCount={selection.selectedCount}
        hiddenCount={selection.hiddenCount}
        entity={['solicitud', 'solicitudes']}
        onClear={selection.clearSelection}
        busy={batchBusy}
        actions={[
          { label: 'Aprobar', icon: CheckCircle, variant: 'primary', onClick: () => void reviewSelected(true) },
          { label: 'Rechazar', icon: XCircle, variant: 'danger', onClick: () => void reviewSelected(false) },
        ]}
      />
    </section>
  )
}

export default GuardianJustificationRequests
