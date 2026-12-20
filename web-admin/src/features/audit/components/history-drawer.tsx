import { useState } from 'react'
import { useInfiniteQuery } from '@tanstack/react-query'
import { History } from 'lucide-react'
import { DrawerBody, DrawerShell } from '@/shared/ui/drawer-shell'
import { Button, ListEmptyState, Skeleton, SwissEmptyState, SwissSelect } from '@/shared/ui'
import { roleLabel } from '@/shared/constants/role-labels'
import { AuditService } from '../api/audit.service'
import { HISTORY_KINDS } from '../lib/change-view'
import type { HistoryItem, HistoryKind } from '../types/audit.types'
import { ChangeList } from './change-list'

export interface HistoryTarget {
  type: 'student' | 'user'
  id: string
  name: string
}

const KIND_OPTIONS = [{ id: 'ALL', label: 'Todo el historial' }, ...HISTORY_KINDS.map(({ id, label }) => ({ id, label }))]
const WHEN = new Intl.DateTimeFormat('es-BO', {
  timeZone: 'America/La_Paz', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false,
})

interface Props {
  target: HistoryTarget | null
  onClose: () => void
}

/** Línea de tiempo de un estudiante o de una cuenta: quién hizo qué, cuándo, y el antes y después. */
export function HistoryDrawer({ target, onClose }: Props) {
  return (
    <DrawerShell
      isOpen={!!target}
      onClose={onClose}
      title="Historial"
      kicker={target?.name}
      icon={<History className="h-5 w-5" />}
      maxWidth="max-w-xl"
    >
      <DrawerBody>{target && <Timeline key={`${target.type}:${target.id}`} target={target} />}</DrawerBody>
    </DrawerShell>
  )
}

function Timeline({ target }: { target: HistoryTarget }) {
  const [kind, setKind] = useState<HistoryKind | ''>('')
  const query = useInfiniteQuery({
    queryKey: ['audit-history', target.type, target.id, kind],
    queryFn: ({ pageParam }) => AuditService.getHistory(target.type, target.id, { kind, cursor: pageParam }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  })
  const items = query.data?.pages.flatMap((p) => p.items) ?? []

  return (
    <div className="flex flex-col gap-5">
      {target.type === 'student' && (
        <SwissSelect
          value={kind || 'ALL'}
          onChange={(v) => setKind(v === 'ALL' ? '' : (v as HistoryKind))}
          options={KIND_OPTIONS}
          placeholder="Tipo"
        />
      )}
      {query.isPending ? (
        <div className="flex flex-col gap-3" aria-busy="true">
          {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-16 w-full" />)}
        </div>
      ) : query.isError && !items.length ? (
        <SwissEmptyState variant="error" action={{ label: 'Reintentar', onClick: () => void query.refetch() }} />
      ) : !items.length ? (
        <ListEmptyState
          entity="movimientos"
          filtered={!!kind}
          onClearFilters={() => setKind('')}
          icon={History}
          noDataDescription="El antes y el después se guardan desde que se activó el modo auditor."
        />
      ) : (
        <>
          <ol className="flex flex-col">
            {items.map((item) => <TimelineItem key={item.id} item={item} />)}
          </ol>
          {query.hasNextPage ? (
            <Button
              variant="secondary"
              className="self-center"
              loading={query.isFetchingNextPage}
              loadingText="Cargando…"
              onClick={() => void query.fetchNextPage()}
            >
              Ver más antiguos
            </Button>
          ) : (
            <p className="text-center text-micro text-uecg-gray">No hay más movimientos.</p>
          )}
        </>
      )}
    </div>
  )
}

function TimelineItem({ item }: { item: HistoryItem }) {
  const { icon: Icon, label } = HISTORY_KINDS.find((k) => k.id === item.kind) ?? HISTORY_KINDS[0]
  return (
    <li className="group relative flex gap-3 pb-6">
      <span className="absolute bottom-0 left-4 top-8 w-px bg-uecg-line group-last:hidden" aria-hidden="true" />
      <span className="relative flex h-8 w-8 shrink-0 items-center justify-center border border-uecg-line bg-uecg-surface-tint text-uecg-blue">
        <Icon className="h-4 w-4" aria-hidden="true" />
        <span className="sr-only">{label}</span>
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold text-uecg-text">{item.title}</p>
        {item.detail && <p className="text-caption text-uecg-gray break-words">{item.detail}</p>}
        <p className="text-micro text-uecg-gray">
          <time dateTime={item.at}>{WHEN.format(new Date(item.at))}</time>
          {item.actor && ` · ${item.actor.name}${item.actor.role ? ` (${roleLabel(item.actor.role)})` : ''}`}
        </p>
        {!!item.changes?.length && (
          <div className="mt-2">
            <ChangeList changes={item.changes} />
          </div>
        )}
      </div>
    </li>
  )
}
