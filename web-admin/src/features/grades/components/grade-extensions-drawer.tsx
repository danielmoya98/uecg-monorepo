import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Clock, Plus, Ban } from 'lucide-react'
import { toast } from 'sonner'
import { DrawerShell, DrawerBody } from '@/shared/ui/drawer-shell'
import { GradesService } from '../api/grades.service'
import { UsersService } from '@/features/users/api/users.service'
import type { CreateGradeExtensionPayload, GradeExtensionRequest, GradeSubmissionExtension } from '../types/grades.types'
import { Spinner, confirm, Button, Tabs } from '@/shared/ui'
import type { ApiError } from '@/shared/api/api-error'
import type { User } from '@/features/users/types/users.types'
import { apiErrorMessage } from '@/shared/api/api-error'

interface GradeExtensionsDrawerProps {
  isOpen: boolean
  onClose: () => void
  trimestersOptions: Array<{ value: string; label: string }>
}

export const GradeExtensionsDrawer = ({
  isOpen,
  onClose,
  trimestersOptions,
}: GradeExtensionsDrawerProps) => {
  const queryClient = useQueryClient()
  const [activeTab, setActiveTab] = useState<'REQUESTS' | 'LIST' | 'CREATE'>('LIST')

  // Form State
  const [selectedTeacherId, setSelectedTeacherId] = useState('')
  const [selectedTrimesterId, setSelectedTrimesterId] = useState(trimestersOptions[0]?.value || '')
  const [reason, setReason] = useState('')
  // Por defecto, 48 h desde que se abre el cajón (hora tomada una sola vez)
  const [now] = useState(() => Date.now())
  const [expiresAt, setExpiresAt] = useState(() => new Date(now + 48 * 60 * 60 * 1000).toISOString().slice(0, 16))

  // Solicitudes enviadas por docentes
  const { data: requests = [] } = useQuery<GradeExtensionRequest[]>({
    queryKey: ['grade-extension-requests'],
    queryFn: () => GradesService.getExtensionRequests(),
    enabled: isOpen,
  })
  const pendingRequests = requests.filter((r) => r.status === 'PENDING')
  const [approveExpiry, setApproveExpiry] = useState(expiresAt)
  const [rejectingId, setRejectingId] = useState<string | null>(null)
  const [rejectNote, setRejectNote] = useState('')

  const approveMutation = useMutation({
    mutationFn: (id: string) =>
      GradesService.approveExtensionRequest(id, { expiresAt: new Date(approveExpiry).toISOString() }),
    onSuccess: () => {
      toast.success('Solicitud aprobada: prórroga concedida')
      queryClient.invalidateQueries({ queryKey: ['grade-extension-requests'] })
      queryClient.invalidateQueries({ queryKey: ['grade-submission-extensions'] })
    },
    onError: (err: ApiError) => toast.error(apiErrorMessage(err, 'No se pudo aprobar')),
  })

  const rejectMutation = useMutation({
    mutationFn: (id: string) => GradesService.rejectExtensionRequest(id, rejectNote.trim()),
    onSuccess: () => {
      toast.success('Solicitud rechazada')
      setRejectingId(null)
      setRejectNote('')
      queryClient.invalidateQueries({ queryKey: ['grade-extension-requests'] })
    },
    onError: (err: ApiError) => toast.error(apiErrorMessage(err, 'No se pudo rechazar')),
  })

  // 1. Query: Extensions list
  const { data: extensions = [], isLoading } = useQuery<GradeSubmissionExtension[]>({
    queryKey: ['grade-submission-extensions'],
    queryFn: () => GradesService.getExtensions(),
    enabled: isOpen,
  })

  // 2. Query: Teachers list
  const { data: teachersData } = useQuery({
    queryKey: ['users-teachers-list'],
    queryFn: () => UsersService.getAll(1, 100, '', 'TEACHER'),
    enabled: isOpen && activeTab === 'CREATE',
  })

  const teachers = teachersData?.data || []

  // 3. Mutation: Create Extension
  const createMutation = useMutation({
    mutationFn: (payload: CreateGradeExtensionPayload) => GradesService.createExtension(payload),
    onSuccess: () => {
      toast.success('Prórroga autorizada correctamente')
      queryClient.invalidateQueries({ queryKey: ['grade-submission-extensions'] })
      queryClient.invalidateQueries({ queryKey: ['grades'] })
      setActiveTab('LIST')
      setReason('')
    },
    onError: (err: ApiError) => {
      toast.error(apiErrorMessage(err, 'Error al autorizar la prórroga'))
    },
  })

  // 4. Mutation: Revoke Extension
  const revokeMutation = useMutation({
    mutationFn: (id: string) => GradesService.revokeExtension(id),
    onSuccess: () => {
      toast.success('Prórroga revocada')
      queryClient.invalidateQueries({ queryKey: ['grade-submission-extensions'] })
      queryClient.invalidateQueries({ queryKey: ['grades'] })
    },
    onError: (err: ApiError) => {
      toast.error(apiErrorMessage(err, 'Error al revocar la prórroga'))
    },
  })

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedTeacherId) {
      toast.warning('Seleccione un docente')
      return
    }
    if (!selectedTrimesterId) {
      toast.warning('Seleccione un trimestre')
      return
    }
    if (!reason.trim()) {
      toast.warning('Especifique el motivo de la prórroga')
      return
    }
    if (!expiresAt) {
      toast.warning('Defina la fecha y hora límite')
      return
    }

    createMutation.mutate({
      teacherId: selectedTeacherId,
      trimesterId: selectedTrimesterId,
      reason: reason.trim(),
      expiresAt: new Date(expiresAt).toISOString(),
    })
  }

  return (
    <DrawerShell
      isOpen={isOpen}
      onClose={onClose}
      title="Gestión de Prórrogas a Docentes"
      kicker="ADMINISTRACIÓN ACADÉMICA"
    >
      <DrawerBody>
      <div className="flex flex-col gap-6">
        {/* Navigation Tabs */}
        <Tabs
          aria-label="Secciones de prórrogas"
          value={activeTab}
          onValueChange={(v) => setActiveTab(v as typeof activeTab)}
          stretch
          items={[
            { value: 'REQUESTS', label: <>Solicitudes{pendingRequests.length > 0 ? ` (${pendingRequests.length})` : ''}</> },
            { value: 'LIST', label: <>Registradas ({extensions.length})</> },
            { value: 'CREATE', label: 'Nueva Prórroga', icon: <Plus className="w-3.5 h-3.5" /> },
          ]}
        />

        {activeTab === 'REQUESTS' ? (
          <div className="flex flex-col gap-3">
            {requests.length === 0 ? (
              <p className="p-10 border border-dashed border-gray-200 text-center text-xs font-bold text-gray-500 uppercase tracking-wider">
                Ningún docente ha solicitado prórroga
              </p>
            ) : (
              requests.map((r) => (
                <div key={r.id} className="border border-uecg-line p-4 bg-white flex flex-col gap-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="text-xs font-black uppercase tracking-tight text-uecg-dark">{r.teacher?.fullName}</h4>
                      <span className="text-micro text-gray-500">
                        {r.trimester?.name?.replace(/_/g, ' ')} ·{' '}
                        {r.teacherAssignment
                          ? `${r.teacherAssignment.subject?.name ?? ''} ${r.teacherAssignment.classroom?.grade ?? ''} "${r.teacherAssignment.classroom?.section ?? ''}"`
                          : 'Todas sus materias'}
                      </span>
                    </div>
                    <span className="text-micro font-black uppercase tracking-wider px-2 py-0.5 border bg-gray-50 text-gray-600 border-gray-300">
                      {r.status === 'PENDING' ? 'Pendiente' : r.status === 'APPROVED' ? 'Aprobada' : r.status === 'REJECTED' ? 'Rechazada' : 'Retirada'}
                    </span>
                  </div>
                  <p className="text-xs text-gray-700 bg-gray-50 p-2 border-l-2 border-uecg-dark italic">"{r.reason}"</p>
                  {r.requestedUntil && (
                    <span className="text-micro text-gray-500">
                      Pide hasta: {new Date(r.requestedUntil).toLocaleString('es-BO', { dateStyle: 'short', timeStyle: 'short' })}
                    </span>
                  )}
                  {r.status === 'PENDING' && (
                    <div className="flex flex-col gap-2 pt-2 border-t border-gray-100">
                      {rejectingId === r.id ? (
                        <>
                          <textarea
                            value={rejectNote}
                            onChange={(e) => setRejectNote(e.target.value)}
                            rows={2}
                            placeholder="Motivo del rechazo (el docente lo verá)"
                            className="uecg-field w-full resize-none"
                          />
                          <div className="flex gap-2 justify-end">
                            <Button variant="secondary" size="sm" onClick={() => setRejectingId(null)}>Cancelar</Button>
                            <Button variant="danger" size="sm"
                              disabled={rejectNote.trim().length < 3 || rejectMutation.isPending}
                              onClick={() => rejectMutation.mutate(r.id)}
                            >
                              Confirmar rechazo
                            </Button>
                          </div>
                        </>
                      ) : (
                        <>
                          <label className="flex flex-col gap-1 text-micro font-black uppercase tracking-widest text-gray-500">
                            Conceder hasta
                            <input
                              type="datetime-local"
                              value={approveExpiry}
                              onChange={(e) => setApproveExpiry(e.target.value)}
                              className="uecg-field font-bold normal-case tracking-normal"
                            />
                          </label>
                          <div className="flex gap-2 justify-end">
                            <Button variant="danger-outline" size="sm" onClick={() => setRejectingId(r.id)}>Rechazar</Button>
                            <Button variant="dark" size="sm"
                              disabled={!approveExpiry || approveMutation.isPending}
                              onClick={() => approveMutation.mutate(r.id)}
                            >
                              Aprobar prórroga
                            </Button>
                          </div>
                        </>
                      )}
                    </div>
                  )}
                  {r.status === 'REJECTED' && r.resolutionNote && (
                    <span className="text-caption text-red-700">Motivo: {r.resolutionNote}</span>
                  )}
                </div>
              ))
            )}
          </div>
        ) : activeTab === 'CREATE' ? (
          <form onSubmit={handleCreate} className="flex flex-col gap-4">
            <div>
              <label className="block text-micro font-black uppercase tracking-widest text-uecg-gray mb-1.5">
                Docente Rezagado *
              </label>
              <select
                value={selectedTeacherId}
                onChange={(e) => setSelectedTeacherId(e.target.value)}
                required
                className="uecg-field w-full font-bold"
              >
                <option value="">Seleccione Docente...</option>
                {teachers.map((t: User) => (
                  <option key={t.id} value={t.id}>
                    {t.fullName} ({t.email})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-micro font-black uppercase tracking-widest text-uecg-gray mb-1.5">
                Trimestre *
              </label>
              <select
                value={selectedTrimesterId}
                onChange={(e) => setSelectedTrimesterId(e.target.value)}
                required
                className="uecg-field w-full font-bold"
              >
                <option value="">Seleccione Trimestre...</option>
                {trimestersOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-micro font-black uppercase tracking-widest text-uecg-gray mb-1.5">
                Fecha y Hora de Expiración *
              </label>
              <input
                type="datetime-local"
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
                required
                className="uecg-field w-full font-bold"
              />
              <span className="text-micro text-gray-500 mt-1 block">
                Una vez cumplida esta fecha, la prórroga expirará automáticamente.
              </span>
            </div>

            <div>
              <label className="block text-micro font-black uppercase tracking-widest text-uecg-gray mb-1.5">
                Motivo / Justificación Legal *
              </label>
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={3}
                placeholder="Ej. Solicitud justificada por baja médica / regularización autorizada por Dirección..."
                required
                className="uecg-field w-full resize-none"
              />
            </div>

            <div className="flex justify-end gap-2 pt-4 border-t border-uecg-line">
              <Button variant="secondary"
                onClick={() => setActiveTab('LIST')}
              >
                Cancelar
              </Button>
              <Button variant="dark"
                type="submit"
                disabled={createMutation.isPending}
              >
                {createMutation.isPending && <Spinner size="sm" label="" />}
                Autorizar Prórroga
              </Button>
            </div>
          </form>
        ) : (
          <div className="flex flex-col gap-3">
            {isLoading ? (
              <div className="flex items-center justify-center p-12 text-gray-400">
                <Spinner size="lg" className="mr-2" />
                <span className="text-xs uppercase font-bold tracking-wider">Cargando prórrogas...</span>
              </div>
            ) : extensions.length === 0 ? (
              <div className="p-10 border border-dashed border-gray-200 text-center">
                <Clock className="w-8 h-8 text-gray-300 mx-auto mb-2" />
                <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">
                  No hay prórrogas concedidas
                </p>
                <p className="text-caption text-gray-400 mt-1">
                  Puede habilitar plazos extraordinarios desde la pestaña "Nueva Prórroga".
                </p>
              </div>
            ) : (
              extensions.map((ext) => {
                const isExpired = new Date(ext.expiresAt).getTime() <= now
                const effectiveStatus = ext.status === 'ACTIVE' && isExpired ? 'EXPIRED' : ext.status

                return (
                  <div
                    key={ext.id}
                    className="border border-uecg-line p-4 bg-white flex flex-col gap-2.5 hover:shadow-sm transition-all"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="text-xs font-black uppercase tracking-tight text-uecg-dark">
                          {ext.teacher?.fullName || 'Docente'}
                        </h4>
                        <span className="text-micro text-gray-500">
                          {ext.teacher?.email} • Trimestre: {ext.trimester?.name || ext.trimesterId}
                        </span>
                      </div>
                      <span
                        className={`text-micro font-black uppercase tracking-wider px-2 py-0.5 border ${
                          effectiveStatus === 'ACTIVE'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                            : effectiveStatus === 'REVOKED'
                            ? 'bg-red-50 text-red-700 border-red-300'
                            : 'bg-gray-100 text-gray-600 border-gray-300'
                        }`}
                      >
                        {effectiveStatus === 'ACTIVE'
                          ? '🟢 Activa'
                          : effectiveStatus === 'REVOKED'
                          ? '🔴 Revocada'
                          : '⚪ Expirada'}
                      </span>
                    </div>

                    <p className="text-xs text-gray-700 bg-gray-50 p-2 border-l-2 border-uecg-dark font-sans italic">
                      "{ext.reason}"
                    </p>

                    <div className="flex items-center justify-between text-micro text-gray-500 pt-1 border-t border-gray-100">
                      <span>
                        Vence: {new Date(ext.expiresAt).toLocaleString('es-BO', { dateStyle: 'short', timeStyle: 'short' })}
                      </span>
                      {effectiveStatus === 'ACTIVE' && (
                        <button
                          type="button"
                          onClick={async () => {
                            const ok = await confirm({
                              title: `¿Revocar la prórroga de ${ext.teacher?.fullName || 'este docente'}?`,
                              description: 'Dejará de poder editar las notas de inmediato.',
                              confirmLabel: 'Revocar prórroga',
                              tone: 'danger',
                            })
                            if (ok) revokeMutation.mutate(ext.id)
                          }}
                          disabled={revokeMutation.isPending}
                          className="text-red-600 hover:text-red-800 font-black uppercase tracking-wider flex items-center gap-1 cursor-pointer"
                        >
                          <Ban className="w-3 h-3" />
                          Revocar
                        </button>
                      )}
                    </div>
                  </div>
                )
              })
            )}
          </div>
        )}
      </div>
      </DrawerBody>
    </DrawerShell>
  )
}
