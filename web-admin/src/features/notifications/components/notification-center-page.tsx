import { useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { ArrowRight, BellOff, CheckCheck, ChevronDown, Download, Mail, MailOpen } from 'lucide-react'
import { useUrlFilters } from '@/shared/hooks/use-url-filters'
import {
  Badge, Button, FilterChips, IconButton, ListEmptyState, PageHeader, PageHeaderButton, Skeleton, SwissEmptyState,
  SwissSearchInput, SwissSelect, Tabs,
} from '@/shared/ui'
import { cn } from '@/shared/utils/cn'
import { downloadFileFromApi } from '@/shared/utils/download'
import { useNotificationActions } from '../hooks/use-notification-actions'
import { useNotificationCenter } from '../hooks/use-notification-center'
import {
  ALL_ICON, CATEGORIES, TYPE_VIEW, categoryLabel, dayTitle, downloadOf, groupNotifications, panelLink, relativeTime,
  type NotificationGroup,
} from '../lib/notification-view'
import type { NotificationCategory, SystemNotification } from '../types/notifications.types'

const FILTERS = { category: '', state: '', priority: '' }
const STATES = [
  { id: 'ALL', label: 'Leídas y no leídas' },
  { id: 'unread', label: 'No leídas' },
  { id: 'read', label: 'Leídas' },
]
const PRIORITIES = [
  { id: 'ALL', label: 'Toda prioridad' },
  { id: 'high', label: 'Urgentes y por atender' },
  { id: 'normal', label: 'Informativas' },
]
const labelOf = (options: { id: string; label: string }[], id: string) => options.find((o) => o.id === id)?.label ?? id

/** Historial completo de notificaciones: por categoría, estado y prioridad, con los avisos repetidos juntos. */
export default function NotificationCenterPage() {
  const list = useUrlFilters(FILTERS)
  const { category, state, priority } = list.values
  const center = useNotificationCenter({ category, state, priority, search: list.q })
  const { setRead, markAll, isMarkingAll } = useNotificationActions()
  const { unread, items } = center

  const total = Object.values(unread).reduce((sum, n) => sum + (n ?? 0), 0)
  const pending = category ? (unread[category as NotificationCategory] ?? 0) : total

  // Un bloque por día; dentro de cada uno, los avisos repetidos van juntos.
  const days: { title: string; groups: NotificationGroup[] }[] = []
  for (const group of groupNotifications(items)) {
    const title = dayTitle(group.items[0].createdAt)
    const last = days[days.length - 1]
    if (last?.title === title) last.groups.push(group)
    else days.push({ title, groups: [group] })
  }

  return (
    <div className="flex w-full flex-col gap-6 pb-16">
      <PageHeader
        breadcrumbs={[{ label: 'Inicio', href: '/dashboard' }, { label: 'Notificaciones' }]}
        title="Notificaciones"
        description="Todo lo que el sistema te avisó, de lo más nuevo a lo más antiguo."
      >
        {pending > 0 && (
          <PageHeaderButton
            variant="secondary"
            icon={CheckCheck}
            isLoading={isMarkingAll}
            onClick={() => markAll((category as NotificationCategory) || undefined)}
          >
            {category ? `Marcar leídas: ${categoryLabel(category)}` : 'Marcar todas como leídas'}
          </PageHeaderButton>
        )}
      </PageHeader>

      <Tabs
        aria-label="Categorías"
        value={category || 'ALL'}
        onValueChange={(v) => list.set({ category: v === 'ALL' ? '' : v })}
        items={[{ id: 'ALL', label: 'Todas', icon: ALL_ICON }, ...CATEGORIES].map(({ id, label, icon: Icon }) => ({
          value: id,
          label,
          icon: <Icon className="h-4 w-4" />,
          badge: id === 'ALL' ? total : unread[id as NotificationCategory],
        }))}
      />

      <div className="flex flex-col gap-4 md:flex-row">
        <div className="flex-1">
          <SwissSearchInput value={list.text} onChange={list.setText} placeholder="Buscar en el título o el mensaje..." />
        </div>
        <SwissSelect
          value={state || 'ALL'}
          onChange={(v) => list.set({ state: v === 'ALL' ? '' : v })}
          options={STATES}
          placeholder="Estado"
        />
        <SwissSelect
          value={priority || 'ALL'}
          onChange={(v) => list.set({ priority: v === 'ALL' ? '' : v })}
          options={PRIORITIES}
          placeholder="Prioridad"
        />
      </div>

      <FilterChips
        chips={[
          list.q && { key: 'q', label: 'Búsqueda', value: list.q, onRemove: list.clearText },
          category && { key: 'category', label: 'Categoría', value: categoryLabel(category) ?? category, onRemove: () => list.set({ category: '' }) },
          state && { key: 'state', label: 'Estado', value: labelOf(STATES, state), onRemove: () => list.set({ state: '' }) },
          priority && { key: 'priority', label: 'Prioridad', value: labelOf(PRIORITIES, priority), onRemove: () => list.set({ priority: '' }) },
        ]}
        onClearAll={list.clear}
      />

      {center.isPending ? (
        <div className="flex flex-col gap-3" aria-busy="true">
          {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-20 w-full" />)}
        </div>
      ) : center.isError && !items.length ? (
        <SwissEmptyState variant="error" action={{ label: 'Reintentar', onClick: () => void center.refetch() }} />
      ) : items.length === 0 ? (
        <ListEmptyState
          filtered={list.isFiltered}
          onClearFilters={list.clear}
          entity="notificaciones"
          icon={BellOff}
          noDataDescription="Cuando el sistema te avise de algo, quedará guardado aquí."
        />
      ) : (
        <div className={cn('flex flex-col gap-6 transition-opacity', center.isPlaceholderData && 'opacity-60')}>
          {days.map((day) => (
            <section key={day.title} aria-label={day.title}>
              <h2 className="mb-2 text-caption font-bold text-uecg-gray first-letter:uppercase">{day.title}</h2>
              <ul className="divide-y divide-uecg-line border border-uecg-line bg-uecg-card">
                {day.groups.map((g) => (
                  <NotificationRow key={g.key} group={g} onSetRead={setRead} />
                ))}
              </ul>
            </section>
          ))}
          {center.hasNextPage ? (
            <Button
              variant="secondary"
              className="self-center"
              loading={center.isFetchingNextPage}
              loadingText="Cargando…"
              onClick={() => void center.fetchNextPage()}
            >
              Ver más antiguas
            </Button>
          ) : (
            <p className="text-center text-micro text-uecg-gray">No hay más notificaciones.</p>
          )}
        </div>
      )}
    </div>
  )
}

interface RowProps {
  group: NotificationGroup
  onSetRead: (items: SystemNotification[], read: boolean) => void
}

function NotificationRow({ group: { items }, onSetRead }: RowProps) {
  const [open, setOpen] = useState(false)
  const navigate = useNavigate()
  const [first] = items
  const { icon: Icon, className } = TYPE_VIEW[first.type] ?? TYPE_VIEW.INFO
  const link = panelLink(first.link)
  const file = downloadOf(first)
  const repeated = items.length > 1

  return (
    <li className={cn('flex items-start gap-3 p-4', !first.read && 'bg-uecg-surface-tint')}>
      <div className={cn('mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center border', className)}>
        <Icon className="h-4 w-4" aria-hidden="true" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <p className={cn('text-sm text-uecg-text', first.read ? 'font-medium' : 'font-bold')}>
            {!first.read && <span className="sr-only">No leída: </span>}
            {first.title}
          </p>
          {repeated && <Badge tone="brand">{items.length} iguales</Badge>}
          {first.type === 'CRITICAL' && <Badge tone="danger">Urgente</Badge>}
          {first.type === 'ACTION_REQUIRED' && <Badge tone="info">Por atender</Badge>}
        </div>
        {!open && <p className="mt-1 text-caption leading-relaxed text-uecg-gray break-words">{first.message}</p>}
        {open && (
          <ul className="mt-2 flex flex-col gap-2 border-l-2 border-uecg-line pl-3">
            {items.map((n) => (
              <li key={n.id} className="text-caption text-uecg-gray break-words">
                {n.message} <span className="text-micro">· {relativeTime(n.createdAt)}</span>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-1 text-micro text-uecg-gray">
          {relativeTime(first.createdAt)}
          {first.category && ` · ${categoryLabel(first.category)}`}
        </p>
        {(link || file || repeated) && (
          <div className="mt-3 flex flex-wrap gap-2">
            {file && (
              <Button
                size="sm"
                leftIcon={<Download className="h-3.5 w-3.5" />}
                onClick={() => {
                  onSetRead(items, true)
                  void downloadFileFromApi(file.endpoint, file.fileName)
                }}
              >
                Descargar ZIP
              </Button>
            )}
            {link && (
              <Button
                size="sm"
                variant="secondary"
                rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
                aria-label={`${first.type === 'ACTION_REQUIRED' ? 'Revisar' : 'Ver'}: ${first.title}`}
                onClick={() => {
                  onSetRead(items, true)
                  void navigate({ href: link })
                }}
              >
                {first.type === 'ACTION_REQUIRED' ? 'Revisar' : 'Ver'}
              </Button>
            )}
            {repeated && (
              <Button
                size="sm"
                variant="ghost"
                aria-expanded={open}
                rightIcon={<ChevronDown className={cn('h-3.5 w-3.5 transition-transform', open && 'rotate-180')} />}
                onClick={() => setOpen((v) => !v)}
              >
                {open ? 'Ocultar' : `Ver los ${items.length}`}
              </Button>
            )}
          </div>
        )}
      </div>
      <IconButton
        size="sm"
        label={`Marcar como ${first.read ? 'no leída' : 'leída'}: ${first.title}`}
        onClick={() => onSetRead(items, !first.read)}
      >
        {first.read ? <Mail className="h-4 w-4" /> : <MailOpen className="h-4 w-4" />}
      </IconButton>
    </li>
  )
}
