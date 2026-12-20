import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useBatchBusy, useBatchSelection } from '@/shared/hooks'
import { plural, runBatch } from '@/shared/lib/batch'
import { SessionsService } from '../api/sessions.service'
import { LogOut, MonitorSmartphone, Globe, Smartphone, BellRing, ShieldAlert, Users } from 'lucide-react'
import { PageHeader } from '@/shared/ui/page-header'
import { DrawerShell, DrawerBody } from '@/shared/ui/drawer-shell'
import { SwissEmptyState, SwissPagination, SwissSearchInput, SwissSelect, SwissTableContainer, Spinner, Button, SkeletonTableRows, SelectBox, SortTh, SwissBatchActionBar, confirm as askConfirm } from '@/shared/ui'
import { useSessions } from '../hooks/use-sessions'
import type { AdminSession } from '../types/sessions.types'
import { roleLabel } from '@/shared/constants/role-labels'
import { Tooltip } from '@/shared/ui/tooltip'

/** La sesión propia no se cierra desde aquí (la API tampoco lo permite). */
const isSelectable = (s: AdminSession) => !s.isCurrent
const NO_SESSIONS: AdminSession[] = []

type Pending = { kind: 'one' | 'user'; session: AdminSession } | null

const DEVICE_OPTIONS = [
  { id: 'ALL', label: 'TODOS LOS DISPOSITIVOS' },
  { id: 'WEB', label: 'WEB' },
  { id: 'MOBILE', label: 'MÓVIL' },
]

const relativeTime = (iso: string) => {
  const diff = Date.now() - new Date(iso).getTime()
  const min = Math.floor(diff / 60000)
  if (min < 1) return 'Ahora mismo'
  if (min < 60) return `Hace ${min} min`
  const h = Math.floor(min / 60)
  if (h < 24) return `Hace ${h} h`
  return `Hace ${Math.floor(h / 24)} d`
}

const isRecent = (iso: string) => Date.now() - new Date(iso).getTime() < 15 * 60 * 1000

/** Columnas por las que se puede ordenar. */
const SORT_COLUMNS = { user: 'Usuario', device: 'Dispositivo', activity: 'Última actividad' }

export default function SessionsPage() {
  const { data, isLoading, isFetching, sort, page, setPage, search, setSearch, filters, setFilters, revokeMutation, revokeUserMutation } =
    useSessions()
  const [pending, setPending] = useState<Pending>(null)

  const sessions = data?.data ?? NO_SESSIONS
  const queryClient = useQueryClient()
  const selection = useBatchSelection(sessions, { isSelectable })
  const [batchBusy, during] = useBatchBusy()

  const closeSelected = async () => {
    const rows = selection.selectedItems
    const people = new Set(rows.map((s) => s.userId)).size
    const ok = await askConfirm({
      title: `¿Cerrar ${plural(rows.length, 'sesión', 'sesiones')} de ${plural(people, 'persona', 'personas')}?`,
      consequences: [
        'Tendrán que volver a ingresar en esos dispositivos, en menos de un minuto.',
        'Lo que estén escribiendo sin guardar se puede perder.',
        'Queda registrado en la auditoría.',
      ],
      confirmLabel: 'Cerrar sesiones',
      tone: 'danger',
    })
    if (!ok) return
    await during(async () => {
      const { failed } = await runBatch({
        items: rows,
        nameOf: (s) => s.user.fullName,
        progress: 'Cerrando sesiones',
        success: (n) => plural(n, 'sesión cerrada', 'sesiones cerradas'),
        run: (s) => SessionsService.revoke(s.id),
        refresh: () => {
          void queryClient.invalidateQueries({ queryKey: ['system-audit-logs'] })
          return queryClient.invalidateQueries({ queryKey: ['admin-sessions'] })
        },
      })
      const failedIds = failed.map((f) => f.item.id)
      selection.deselect(rows.map((s) => s.id).filter((id) => !failedIds.includes(id)))
    })
  }
  const meta = data?.meta
  const busy = revokeMutation.isPending || revokeUserMutation.isPending

  const confirm = () => {
    if (!pending) return
    const done = { onSuccess: () => setPending(null) }
    if (pending.kind === 'one') revokeMutation.mutate(pending.session.id, done)
    else revokeUserMutation.mutate(pending.session.userId, done)
  }

  return (
    <div className="flex flex-col gap-6 w-full">
      <PageHeader
        title="Sesiones Activas"
        description="Dispositivos con sesión abierta. Cerrar una sesión invalida el acceso en menos de un minuto."
      >
        <div className="flex items-center gap-3 border border-uecg-line bg-white px-4 py-3">
          <Users className="w-4 h-4 text-uecg-blue" />
          <span className="text-micro font-black uppercase tracking-widest text-uecg-dark">
            {meta?.allSessions ?? 0} sesiones en total
          </span>
        </div>
      </PageHeader>

      <div className="flex flex-col md:flex-row gap-4">
        <div className="flex-1">
          <SwissSearchInput value={search} onChange={setSearch} placeholder="BUSCAR POR USUARIO, CORREO, DISPOSITIVO O IP..." />
        </div>
        <SwissSelect
          value={filters.deviceType || 'ALL'}
          onChange={(v) => setFilters({ deviceType: v === 'ALL' ? '' : (v as 'WEB' | 'MOBILE') })}
          options={DEVICE_OPTIONS}
          placeholder="DISPOSITIVO"
          icon={MonitorSmartphone}
        />
      </div>

      <SwissTableContainer viewId="sessions" sort={sort} sortColumns={SORT_COLUMNS} isFetching={isFetching} isPending={isLoading}>
        <table className="w-full text-left border-collapse text-xs">
          <thead className="sticky top-0 z-10 bg-gray-50 border-b border-uecg-line">
            <tr className="text-micro font-black uppercase tracking-widest text-uecg-gray">
              <th className="px-3 py-3.5 w-10 text-center">
                <SelectBox
                  label="Seleccionar todas las de esta página"
                  checked={selection.isAllSelected}
                  indeterminate={selection.isIndeterminate}
                  onToggle={selection.toggleSelectAll}
                />
              </th>
              <SortTh sort={sort} column="user" className="px-4 py-3.5">Usuario</SortTh>
              <SortTh sort={sort} column="device" className="px-4 py-3.5">Dispositivo</SortTh>
              <th className="px-4 py-3.5">IP</th>
              <SortTh sort={sort} column="activity" className="px-4 py-3.5">Última actividad</SortTh>
              <th className="px-4 py-3.5 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <SkeletonTableRows rows={6} columns={6} />
            ) : sessions.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-0">
                  <SwissEmptyState icon={MonitorSmartphone} title="Sin sesiones" description="No hay sesiones que coincidan con los filtros." />
                </td>
              </tr>
            ) : (
              sessions.map((s) => {
                const mobile = s.deviceType.startsWith('MOBILE')
                const DeviceIcon = mobile ? Smartphone : Globe
                return (
                  <tr key={s.id} className={`border-b border-uecg-line hover:bg-blue-50/20 transition-colors ${selection.isSelected(s.id) ? 'bg-blue-50/30 dark:bg-blue-950/20' : ''}`}>
                    <td className="px-3 py-3 text-center">
                      <SelectBox
                        label={`Seleccionar la sesión de ${s.user.fullName} en ${s.deviceName || 'dispositivo desconocido'}`}
                        checked={selection.isSelected(s.id)}
                        onToggle={() => selection.toggleSelect(s.id)}
                        disabled={s.isCurrent}
                        disabledReason="es tu sesión actual"
                      />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-col">
                        <span className="font-black text-xs uppercase tracking-tight text-uecg-text">{s.user.fullName}</span>
                        <span className="text-micro font-bold tracking-widest text-uecg-gray">{s.user.email}</span>
                        <span className="mt-1 w-fit border border-uecg-line bg-gray-50 px-1.5 py-0.5 text-micro font-black uppercase tracking-widest text-uecg-blue">
                          {roleLabel(s.user.role)}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <DeviceIcon className="w-4 h-4 text-uecg-blue shrink-0" />
                        <div className="flex flex-col">
                          <span className="text-caption font-bold text-uecg-text">{s.deviceName || 'Dispositivo desconocido'}</span>
                          <span className="flex items-center gap-2 text-micro font-black uppercase tracking-widest text-uecg-gray">
                            {mobile ? 'Móvil' : 'Web'}
                            {s.hasPush && <span className="inline-flex items-center gap-1 text-emerald-700"><BellRing className="w-3 h-3" /> Push</span>}
                            {s.isCurrent && <span className="text-uecg-blue">Tu sesión</span>}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 tabular-nums text-micro text-uecg-gray">{s.ipAddress || '—'}</td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-2 text-micro font-bold uppercase tracking-widest text-uecg-text">
                        <i className={`h-2 w-2 rounded-full ${isRecent(s.lastActiveAt) ? 'bg-emerald-500 animate-pulse' : 'bg-gray-300'}`} />
                        {relativeTime(s.lastActiveAt)}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        <Button variant="secondary"
                          disabled={s.isCurrent}
                          onClick={() => setPending({ kind: 'one', session: s })}
                          title={s.isCurrent ? 'Es tu sesión actual' : 'Cerrar esta sesión'}
                        >
                          <LogOut className="w-3.5 h-3.5" /> Cerrar
                        </Button>
                        <Tooltip content={"Cerrar todas las sesiones de este usuario"}>
                          <button
                            type="button"
                            onClick={() => setPending({ kind: 'user', session: s })}
                            className="flex items-center gap-1.5 border border-red-100 bg-red-50 px-2.5 py-2 text-micro font-black uppercase tracking-widest text-red-700 hover:bg-red-600 hover:text-white cursor-pointer"
                          >
                            <ShieldAlert className="w-3.5 h-3.5" /> Todas
                          </button>
                        </Tooltip>
                      </div>
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </SwissTableContainer>

      {meta && (
        <SwissPagination page={page} totalPages={meta.totalPages} totalItems={meta.total} onPageChange={setPage} />
      )}

      <SwissBatchActionBar
        selectedCount={selection.selectedCount}
        hiddenCount={selection.hiddenCount}
        entity={['sesión', 'sesiones']}
        onClear={selection.clearSelection}
        busy={batchBusy}
        actions={[{ label: 'Cerrar sesiones', icon: LogOut, variant: 'danger', onClick: () => void closeSelected() }]}
      />

      <DrawerShell
        isOpen={!!pending}
        onClose={() => setPending(null)}
        title={pending?.kind === 'user' ? 'Cerrar todas las sesiones' : 'Cerrar sesión'}
        kicker="Seguridad"
        icon={<ShieldAlert className="w-5 h-5 text-white" />}
        headerVariant="warning"
        isSubmitting={busy}
        maxWidth="max-w-[440px]"
      >
        <DrawerBody className="flex flex-col gap-4">
          <p className="text-xs leading-relaxed text-uecg-text">
            {pending?.kind === 'user'
              ? `Se cerrarán todas las sesiones de ${pending.session.user.fullName}. Tendrá que volver a iniciar sesión en cada dispositivo.`
              : `Se cerrará la sesión de ${pending?.session.user.fullName} en ${pending?.session.deviceName || 'este dispositivo'}.`}
          </p>
          <p className="border border-amber-100 bg-amber-50 p-3 text-caption font-bold text-amber-700">
            El acceso se invalida en menos de un minuto. Esta acción queda registrada en la auditoría.
          </p>
        </DrawerBody>
        <div className="p-4 sm:p-5 border-t border-uecg-line bg-gray-50 flex flex-wrap justify-end gap-3 shrink-0">
          <button type="button" onClick={() => setPending(null)} disabled={busy} className="px-5 py-3 text-micro font-black uppercase tracking-widest text-uecg-gray hover:bg-gray-200 cursor-pointer disabled:opacity-40">
            Cancelar
          </button>
          <Button variant="danger" size="lg" onClick={confirm} disabled={busy}>
            {busy && <Spinner size="md" label="" />} Confirmar
          </Button>
        </div>
      </DrawerShell>
    </div>
  )
}
