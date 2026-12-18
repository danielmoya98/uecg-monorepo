import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, Clock, Send, XCircle, Ban } from 'lucide-react'
import { toast } from 'sonner'
import { DrawerShell, DrawerBody } from '@/shared/ui/drawer-shell'
import { GradesService } from '../api/grades.service'
import type { ExtensionRequestStatus } from '../types/grades.types'
import { Spinner, Button, SwissFormSelect, SwissTextarea } from '@/shared/ui'
import type { ApiError } from '@/shared/api/api-error'
import { apiErrorMessage } from '@/shared/api/api-error'

interface Props {
  isOpen: boolean
  onClose: () => void
  trimestersOptions: Array<{ value: string; label: string }>
  defaultTrimesterId?: string
  /** Materia/curso seleccionado en la planilla (opcional) */
  currentAssignment?: { id: string; label: string } | null
}

const STATUS: Record<ExtensionRequestStatus, { label: string; cls: string }> = {
  PENDING: { label: 'En revisión', cls: 'bg-amber-50 text-amber-700 border-amber-300' },
  APPROVED: { label: 'Aprobada', cls: 'bg-emerald-50 text-emerald-700 border-emerald-300' },
  REJECTED: { label: 'Rechazada', cls: 'bg-red-50 text-red-700 border-red-300' },
  CANCELLED: { label: 'Retirada', cls: 'bg-gray-100 text-gray-600 border-gray-300' },
}

const fmt = (d?: string | null) =>
  d ? new Date(d).toLocaleString('es-BO', { dateStyle: 'short', timeStyle: 'short' }) : ''

/** El docente pide más plazo a Dirección para cargar notas de un trimestre cerrado. */
export function GradeExtensionRequestDrawer({
  isOpen,
  onClose,
  trimestersOptions,
  defaultTrimesterId,
  currentAssignment,
}: Props) {
  const queryClient = useQueryClient()
  const [pickedTrimester, setPickedTrimester] = useState('')
  const trimesterId = pickedTrimester || defaultTrimesterId || trimestersOptions[0]?.value || ''
  const [scope, setScope] = useState<'ALL' | 'CURRENT'>(currentAssignment ? 'CURRENT' : 'ALL')
  const [reason, setReason] = useState('')
  const [until, setUntil] = useState('')

  const { data: requests = [], isLoading } = useQuery({
    queryKey: ['my-extension-requests'],
    queryFn: () => GradesService.getMyExtensionRequests(),
    enabled: isOpen,
  })

  const createMutation = useMutation({
    mutationFn: () =>
      GradesService.createExtensionRequest({
        trimesterId,
        teacherAssignmentId: scope === 'CURRENT' && currentAssignment ? currentAssignment.id : undefined,
        reason: reason.trim(),
        requestedUntil: until ? new Date(until).toISOString() : undefined,
      }),
    onSuccess: () => {
      toast.success('Solicitud enviada a Dirección')
      setReason('')
      setUntil('')
      queryClient.invalidateQueries({ queryKey: ['my-extension-requests'] })
    },
    onError: (err: ApiError) => {
      toast.error(apiErrorMessage(err, 'No se pudo enviar la solicitud'))
    },
  })

  const cancelMutation = useMutation({
    mutationFn: (id: string) => GradesService.cancelExtensionRequest(id),
    onSuccess: () => {
      toast.success('Solicitud retirada')
      queryClient.invalidateQueries({ queryKey: ['my-extension-requests'] })
    },
    onError: (e) => toast.error(apiErrorMessage(e, 'No se pudo retirar la solicitud')),
  })

  const canSend = !!trimesterId && reason.trim().length >= 10 && !createMutation.isPending

  return (
    <DrawerShell isOpen={isOpen} onClose={onClose} title="Solicitar prórroga de notas" kicker="CALIFICACIONES">
      <DrawerBody>
        <div className="flex flex-col gap-6">
          <p className="text-caption text-uecg-gray leading-relaxed">
            Si el trimestre ya cerró y aún te faltan notas, pide más plazo. Dirección revisa tu solicitud y te avisa
            con una notificación.
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (canSend) createMutation.mutate()
            }}
            className="flex flex-col gap-4"
          >
            <label className="flex flex-col gap-1.5 text-micro font-black uppercase tracking-widest text-uecg-gray">
              Trimestre
              <SwissFormSelect
                value={trimesterId}
                onChange={(e) => setPickedTrimester(e.target.value)}
                className="uecg-field font-bold normal-case tracking-normal"
              >
                {trimestersOptions.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </SwissFormSelect>
            </label>

            <div className="flex flex-col gap-1.5">
              <span className="text-micro font-black uppercase tracking-widest text-uecg-gray">¿Para qué materias?</span>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setScope('ALL')}
                  aria-pressed={scope === 'ALL'}
                  className={`p-2.5 border text-caption font-black uppercase tracking-wider cursor-pointer ${scope === 'ALL' ? 'bg-uecg-blue text-white border-uecg-blue' : 'border-uecg-line text-uecg-dark'}`}
                >
                  Todas mis materias
                </button>
                <button
                  type="button"
                  disabled={!currentAssignment}
                  onClick={() => setScope('CURRENT')}
                  aria-pressed={scope === 'CURRENT'}
                  className={`p-2.5 border text-caption font-black uppercase tracking-wider cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${scope === 'CURRENT' ? 'bg-uecg-blue text-white border-uecg-blue' : 'border-uecg-line text-uecg-dark'}`}
                >
                  Solo la seleccionada
                </button>
              </div>
              {currentAssignment && scope === 'CURRENT' && (
                <span className="text-micro text-uecg-gray">{currentAssignment.label}</span>
              )}
            </div>

            <label className="flex flex-col gap-1.5 text-micro font-black uppercase tracking-widest text-uecg-gray">
              Motivo (mínimo 10 caracteres)
              <SwissTextarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={3}
                maxLength={1000}
                placeholder="Ej. Licencia médica del 10 al 17 de noviembre; me faltan las notas de Saber y Hacer."
                className="uecg-field normal-case tracking-normal resize-none"
              />
            </label>

            <label className="flex flex-col gap-1.5 text-micro font-black uppercase tracking-widest text-uecg-gray">
              ¿Hasta cuándo lo necesitas? (opcional)
              <input
                type="datetime-local"
                value={until}
                onChange={(e) => setUntil(e.target.value)}
                className="uecg-field font-bold normal-case tracking-normal"
              />
            </label>

            <Button variant="dark" size="lg"
              type="submit"
              disabled={!canSend}
            >
              {createMutation.isPending ? <Spinner size="md" label="" /> : <Send className="w-4 h-4" />}
              Enviar solicitud
            </Button>
          </form>

          <div className="flex flex-col gap-3">
            <span className="text-micro font-black uppercase tracking-widest text-uecg-gray">Mis solicitudes</span>
            {isLoading ? (
              <div className="p-6 text-center text-gray-400"><Spinner size="md" label="" className="w-5 h-5 mx-auto" /></div>
            ) : requests.length === 0 ? (
              <p className="p-6 border border-dashed border-gray-200 text-center text-caption text-gray-500">
                Aún no has enviado solicitudes.
              </p>
            ) : (
              requests.map((r) => (
                <div key={r.id} className="border border-uecg-line bg-white p-3 flex flex-col gap-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-black uppercase text-uecg-dark">
                        {r.trimester?.name?.replace(/_/g, ' ') ?? 'Trimestre'}
                      </p>
                      <p className="text-micro text-gray-500">
                        {r.teacherAssignment
                          ? `${r.teacherAssignment.subject?.name ?? ''} · ${r.teacherAssignment.classroom?.grade ?? ''} "${r.teacherAssignment.classroom?.section ?? ''}"`
                          : 'Todas mis materias'}{' '}
                        · {fmt(r.createdAt)}
                      </p>
                    </div>
                    <span className={`text-micro font-black uppercase tracking-wider px-2 py-0.5 border whitespace-nowrap ${STATUS[r.status].cls}`}>
                      {STATUS[r.status].label}
                    </span>
                  </div>
                  <p className="text-xs text-gray-700 bg-gray-50 p-2 border-l-2 border-uecg-dark italic">"{r.reason}"</p>
                  {r.status === 'REJECTED' && r.resolutionNote && (
                    <p className="flex items-start gap-1.5 text-caption text-red-700">
                      <XCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" /> {r.resolutionNote}
                    </p>
                  )}
                  {r.status === 'APPROVED' && (
                    <p className="flex items-center gap-1.5 text-caption text-emerald-700">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Aprobada por {r.resolvedBy?.fullName ?? 'Dirección'}. Ya puedes cargar notas.
                    </p>
                  )}
                  {r.status === 'PENDING' && (
                    <div className="flex items-center justify-between text-micro text-gray-500">
                      <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> Esperando respuesta</span>
                      <button
                        type="button"
                        onClick={() => cancelMutation.mutate(r.id)}
                        disabled={cancelMutation.isPending}
                        className="flex items-center gap-1 text-red-600 font-black uppercase tracking-wider cursor-pointer"
                      >
                        <Ban className="w-3 h-3" /> Retirar
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </DrawerBody>
    </DrawerShell>
  )
}
