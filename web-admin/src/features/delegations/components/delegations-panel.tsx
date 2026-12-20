import { useState } from 'react'
import { KeyRound, Plus } from 'lucide-react'
import { roleLabel } from '@/shared/constants/role-labels'
import {
  Badge,
  Button,
  SkeletonTableRows,
  SwissEmptyState,
  SwissPagination,
  SwissSearchInput,
  SwissTableContainer,
  Tabs,
  confirm,
  type BadgeTone,
} from '@/shared/ui'
import { useDelegations, useRevokeDelegation } from '../hooks/use-delegations'
import { lastDayLabel, startLabel } from '../lib/delegation-rules'
import type { Delegation, DelegationStatus } from '../types/delegations.types'

const STATUS: Record<DelegationStatus, { label: string; tone: BadgeTone }> = {
  ACTIVE: { label: 'Vigente', tone: 'success' },
  SCHEDULED: { label: 'Programada', tone: 'info' },
  INEFFECTIVE: { label: 'Sin efecto', tone: 'warning' },
  EXPIRED: { label: 'Terminada', tone: 'neutral' },
  REVOKED: { label: 'Retirada', tone: 'neutral' },
}

/** Quién tiene tareas delegadas, hasta cuándo, y el historial. */
export function DelegationsPanel({ onDelegate }: { onDelegate: () => void }) {
  const [scope, setScope] = useState<'current' | 'history'>('current')
  return (
    <div className="flex flex-col gap-4">
      <Tabs
        aria-label="Estado de las tareas delegadas"
        value={scope}
        onValueChange={(v) => setScope(v as 'current' | 'history')}
        items={[
          { value: 'current', label: 'Vigentes y programadas' },
          { value: 'history', label: 'Historial' },
        ]}
      />
      <DelegationsList key={scope} scope={scope} onDelegate={onDelegate} />
    </div>
  )
}

function DelegationsList({ scope, onDelegate }: { scope: 'current' | 'history'; onDelegate: () => void }) {
  const { data, isPending, isFetching, isError, refetch, search, setSearch, page, setPage } = useDelegations(scope)
  const revoke = useRevokeDelegation()
  const current = scope === 'current'
  const rows = data?.data ?? []
  const columns = current ? 6 : 5

  const remove = async (d: Delegation) => {
    const ok = await confirm({
      title: `¿Quitar «${d.taskLabel}» a ${d.user.fullName}?`,
      consequences: [
        'Pierde el acceso al instante; lo que ya hizo se conserva.',
        'Recibirá un aviso.',
        'Su cuenta y su rol siguen igual.',
      ],
      confirmLabel: 'Quitar tarea',
      tone: 'danger',
    })
    if (ok) revoke.mutate(d)
  }

  return (
    <>
      <SwissSearchInput value={search} onChange={setSearch} placeholder="Buscar por quien recibe o quien delega..." />
      <SwissTableContainer isFetching={isFetching} isPending={isPending}>
        <table className="w-full border-collapse text-left text-xs">
          <thead className="sticky top-0 z-10 border-b border-uecg-line bg-gray-50">
            <tr className="text-micro font-black uppercase tracking-widest text-uecg-gray">
              <th className="px-4 py-3.5">Persona</th>
              <th className="px-4 py-3.5">Tarea</th>
              <th className="px-4 py-3.5">Fechas</th>
              <th className="px-4 py-3.5">Estado</th>
              <th className="px-4 py-3.5">Delegó</th>
              {current && <th className="px-4 py-3.5 text-right">Acciones</th>}
            </tr>
          </thead>
          <tbody>
            {isPending ? (
              <SkeletonTableRows rows={4} columns={columns} />
            ) : isError || rows.length === 0 ? (
              <tr>
                <td colSpan={columns} className="p-0">
                  {isError ? (
                    <SwissEmptyState variant="error" action={{ label: 'Reintentar', onClick: () => void refetch() }} />
                  ) : search ? (
                    <SwissEmptyState variant="no-results" onClearFilters={() => setSearch('')} />
                  ) : current ? (
                    <SwissEmptyState
                      icon={KeyRound}
                      title="Nadie tiene tareas delegadas"
                      description="Encarga una tarea por unos días sin cambiar el rol de la persona ni compartir tu cuenta."
                      action={{ label: 'Delegar tarea', onClick: onDelegate, icon: <Plus className="h-4 w-4" /> }}
                    />
                  ) : (
                    <SwissEmptyState
                      icon={KeyRound}
                      title="Sin historial todavía"
                      description="Aquí quedan las tareas que vencieron o se quitaron."
                    />
                  )}
                </td>
              </tr>
            ) : (
              rows.map((d) => (
                <tr key={d.id} className="border-b border-uecg-line transition-colors hover:bg-uecg-surface">
                  <td className="px-4 py-3">
                    <p className="font-bold text-uecg-text">{d.user.fullName}</p>
                    <p className="text-micro text-uecg-gray">{roleLabel(d.user.role ?? '')}</p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-bold text-uecg-text">{d.taskLabel}</p>
                    <p className="max-w-xs text-micro text-uecg-gray">{d.reason}</p>
                  </td>
                  <td className="px-4 py-3 tabular-nums text-uecg-text">
                    {startLabel(d.startsAt)} – {lastDayLabel(d.expiresAt)}
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone={STATUS[d.status].tone}>{STATUS[d.status].label}</Badge>
                    {d.status === 'INEFFECTIVE' && (
                      <p className="mt-1 max-w-48 text-micro text-uecg-gray">
                        Quien la dio o quien la recibió ya no cumple las condiciones.
                      </p>
                    )}
                    {d.status === 'REVOKED' && d.revokedAt && (
                      <p className="mt-1 text-micro text-uecg-gray">
                        {startLabel(d.revokedAt)}
                        {d.revokedBy && ` · ${d.revokedBy}`}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3 text-uecg-text">{d.grantedBy.fullName}</td>
                  {current && (
                    <td className="px-4 py-3 text-right">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => void remove(d)}
                        loading={revoke.isPending && revoke.variables?.id === d.id}
                        aria-label={`Quitar «${d.taskLabel}» a ${d.user.fullName}`}
                      >
                        Quitar
                      </Button>
                    </td>
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </SwissTableContainer>
      {(data?.meta?.totalPages ?? 0) > 1 && (
        <SwissPagination
          page={page}
          totalPages={data!.meta.totalPages}
          totalItems={data!.meta.total}
          itemLabel="delegaciones"
          onPageChange={setPage}
        />
      )}
    </>
  )
}
