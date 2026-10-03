import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Clock, Plus, Ban, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { DrawerShell } from '@/shared/ui/drawer-shell'
import { GradesService } from '../api/grades.service'
import { UsersService } from '@/features/users/api/users.service'
import type { CreateGradeExtensionPayload, GradeSubmissionExtension } from '../types/grades.types'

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
  const [activeTab, setActiveTab] = useState<'LIST' | 'CREATE'>('LIST')

  // Form State
  const [selectedTeacherId, setSelectedTeacherId] = useState('')
  const [selectedTrimesterId, setSelectedTrimesterId] = useState(trimestersOptions[0]?.value || '')
  const [reason, setReason] = useState('')
  // Default to 48 hours from now
  const defaultExpiry = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString().slice(0, 16)
  const [expiresAt, setExpiresAt] = useState(defaultExpiry)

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
    onError: (err: any) => {
      toast.error(err.response?.data?.message || 'Error al autorizar la prórroga')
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
    onError: (err: any) => {
      toast.error(err.response?.data?.message || 'Error al revocar la prórroga')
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
      <div className="flex flex-col gap-6">
        {/* Navigation Tabs */}
        <div className="flex border-b border-uecg-line">
          <button
            type="button"
            onClick={() => setActiveTab('LIST')}
            className={`px-4 py-2 text-xs font-black uppercase tracking-wider border-b-2 transition-all ${
              activeTab === 'LIST'
                ? 'border-uecg-dark text-uecg-dark bg-gray-50'
                : 'border-transparent text-gray-500 hover:text-gray-900'
            }`}
          >
            Prórrogas Registradas ({extensions.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('CREATE')}
            className={`px-4 py-2 text-xs font-black uppercase tracking-wider border-b-2 transition-all flex items-center gap-1.5 ${
              activeTab === 'CREATE'
                ? 'border-uecg-dark text-uecg-dark bg-gray-50'
                : 'border-transparent text-gray-500 hover:text-gray-900'
            }`}
          >
            <Plus className="w-3.5 h-3.5" />
            Otorgar Nueva Prórroga
          </button>
        </div>

        {activeTab === 'CREATE' ? (
          <form onSubmit={handleCreate} className="flex flex-col gap-4">
            <div>
              <label className="block text-[10px] font-black uppercase tracking-widest text-uecg-gray mb-1.5">
                Docente Rezagado *
              </label>
              <select
                value={selectedTeacherId}
                onChange={(e) => setSelectedTeacherId(e.target.value)}
                required
                className="w-full border border-uecg-line bg-white p-2.5 text-xs font-bold text-uecg-dark focus:outline-none focus:ring-1 focus:ring-uecg-dark"
              >
                <option value="">Seleccione Docente...</option>
                {teachers.map((t: any) => (
                  <option key={t.id} value={t.id}>
                    {t.fullName} ({t.email})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-black uppercase tracking-widest text-uecg-gray mb-1.5">
                Trimestre *
              </label>
              <select
                value={selectedTrimesterId}
                onChange={(e) => setSelectedTrimesterId(e.target.value)}
                required
                className="w-full border border-uecg-line bg-white p-2.5 text-xs font-bold text-uecg-dark focus:outline-none focus:ring-1 focus:ring-uecg-dark"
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
              <label className="block text-[10px] font-black uppercase tracking-widest text-uecg-gray mb-1.5">
                Fecha y Hora de Expiración *
              </label>
              <input
                type="datetime-local"
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
                required
                className="w-full border border-uecg-line bg-white p-2.5 text-xs font-bold text-uecg-dark focus:outline-none focus:ring-1 focus:ring-uecg-dark"
              />
              <span className="text-[10px] text-gray-500 mt-1 block">
                Una vez cumplida esta fecha, la prórroga expirará automáticamente.
              </span>
            </div>

            <div>
              <label className="block text-[10px] font-black uppercase tracking-widest text-uecg-gray mb-1.5">
                Motivo / Justificación Legal *
              </label>
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={3}
                placeholder="Ej. Solicitud justificada por baja médica / regularización autorizada por Dirección..."
                required
                className="w-full border border-uecg-line bg-white p-2.5 text-xs text-uecg-dark focus:outline-none focus:ring-1 focus:ring-uecg-dark resize-none"
              />
            </div>

            <div className="flex justify-end gap-2 pt-4 border-t border-uecg-line">
              <button
                type="button"
                onClick={() => setActiveTab('LIST')}
                className="px-4 py-2 border border-uecg-line text-xs font-black uppercase tracking-wider text-gray-600 hover:bg-gray-100"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={createMutation.isPending}
                className="px-5 py-2 bg-uecg-dark text-white text-xs font-black uppercase tracking-wider hover:bg-uecg-blue transition-colors disabled:opacity-50 flex items-center gap-2"
              >
                {createMutation.isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Autorizar Prórroga
              </button>
            </div>
          </form>
        ) : (
          <div className="flex flex-col gap-3">
            {isLoading ? (
              <div className="flex items-center justify-center p-12 text-gray-400">
                <Loader2 className="w-6 h-6 animate-spin mr-2" />
                <span className="text-xs uppercase font-bold tracking-wider">Cargando prórrogas...</span>
              </div>
            ) : extensions.length === 0 ? (
              <div className="p-10 border border-dashed border-gray-200 text-center">
                <Clock className="w-8 h-8 text-gray-300 mx-auto mb-2" />
                <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">
                  No hay prórrogas concedidas
                </p>
                <p className="text-[11px] text-gray-400 mt-1">
                  Puede habilitar plazos extraordinarios desde la pestaña "Otorgar Nueva Prórroga".
                </p>
              </div>
            ) : (
              extensions.map((ext) => {
                const isExpired = new Date(ext.expiresAt).getTime() <= Date.now()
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
                        <span className="text-[10px] text-gray-500">
                          {ext.teacher?.email} • Trimestre: {ext.trimester?.name || ext.trimesterId}
                        </span>
                      </div>
                      <span
                        className={`text-[9px] font-black uppercase tracking-wider px-2 py-0.5 border ${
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

                    <div className="flex items-center justify-between text-[10px] text-gray-500 pt-1 border-t border-gray-100">
                      <span>
                        Vence: {new Date(ext.expiresAt).toLocaleString('es-BO', { dateStyle: 'short', timeStyle: 'short' })}
                      </span>
                      {effectiveStatus === 'ACTIVE' && (
                        <button
                          type="button"
                          onClick={() => {
                            if (confirm('¿Está seguro de revocar esta prórroga de inmediato?')) {
                              revokeMutation.mutate(ext.id)
                            }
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
    </DrawerShell>
  )
}
