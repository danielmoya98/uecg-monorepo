import { FilterChips, ListEmptyState, SwissEmptyState, Tabs } from '@/shared/ui'
import { ROLE_OPTIONS, USER_STATUS_OPTIONS } from '../lib/user-filter-options'
import { useCallback, useState } from 'react'
import { KeyRound, UsersRound } from 'lucide-react'
import { useRouteContext } from '@tanstack/react-router'
import { useBatchSelection } from '@/shared/hooks'

import { useUsersData } from '../hooks/use-users-data'
import { UsersHeader } from './users-header'
import UsersFilters from './users-filters'
import UsersTable from './users-table'
import UsersGrid, { type DisplayUser } from './users-grid'
import { UsersBatchBar } from './users-batch-bar'
import UsersPagination from './users-pagination'
import UserDrawer from './user-drawer'
import { DelegationsPanel } from '@/features/delegations/components/delegations-panel'
import { HistoryDrawer, type HistoryTarget } from '@/features/audit'
import { DelegateTaskDialog, type DelegateTo } from '@/features/delegations/components/delegate-task-dialog'

export default function UsersPage() {
  // 1. Doble Escudo de Seguridad ABAC (Router context)
  const { can, user } = useRouteContext({ from: '/_authenticated' })
  const canManageUsers = can('manage:all', 'User')

  // 2. Consumimos el Hook Co-localizado Autónomo
  const {
    // Filtros y Paginación
    list,
    viewMode,
    setViewMode,

    // Drawer y Selección
    isDrawerOpen,
    drawerMode,
    selectedUser,
    handleAction,
    closeDrawer,

    // Datos
    displayUsers,
    meta,
    isPending,
    isFetching,
    refetch,

    // Mutaciones
    createMutation,
    updateMutation,
    deleteMutation,
    reactivateMutation,
    deactivateUser,
    reactivateUser,
    resetPasswordMutation,
  } = useUsersData()
  const { values: filters, page, setPage } = list
  const onDelegations = filters.tab === 'delegations'
  // Diálogo «Delegar tarea»: con la persona ya elegida desde su fila, o vacío.
  const [delegate, setDelegate] = useState<{ open: boolean; to: DelegateTo | null }>({ open: false, to: null })
  const [history, setHistory] = useState<HistoryTarget | null>(null)
  const isSelectable = useCallback((u: DisplayUser) => u.id !== user?.id, [user?.id])
  const selection = useBatchSelection<DisplayUser>(displayUsers, { isSelectable })

  // Alerta de Acceso Restringido síncrono
  if (!canManageUsers) {
    return (
      <div className="border border-uecg-line bg-uecg-card w-full min-h-[400px] flex items-center justify-center">
        <SwissEmptyState variant="no-permission" title="Tu rol no tiene acceso a la gestión de usuarios" />
      </div>
    )
  }

  // Estado vacío: «sin resultados» si hay filtros, «sin datos» en el primer uso.
  const emptyState = (
    <ListEmptyState
      entity="usuarios"
      filtered={list.isFiltered}
      onClearFilters={list.clear}
      createAction={{ label: 'Registrar usuario', onClick: () => handleAction('create') }}
    />
  )

  return (
    <div className="flex flex-col gap-6 w-full relative animate-in fade-in duration-300 min-h-[calc(100vh-140px)] justify-between pb-8">
      <div className="flex flex-col gap-6 w-full relative">

        {/* CABECERA (Brutalismo Suizo) */}
        <UsersHeader
          onOpenCreate={() => handleAction('create')}
          onDelegate={onDelegations ? () => setDelegate({ open: true, to: null }) : undefined}
          isFetching={isFetching}
          isPending={isPending}
        />

        <Tabs
          aria-label="Secciones de usuarios"
          value={onDelegations ? 'delegations' : 'accounts'}
          onValueChange={(tab) => list.set({ tab })}
          items={[
            { value: 'accounts', label: 'Cuentas', icon: <UsersRound className="w-4 h-4" /> },
            { value: 'delegations', label: 'Tareas delegadas', icon: <KeyRound className="w-4 h-4" /> },
          ]}
        />

        {onDelegations ? <DelegationsPanel onDelegate={() => setDelegate({ open: true, to: null })} /> : (<>
        {/* FILTROS (Buscador, Toggle y Rol Combobox) */}
        <UsersFilters
          searchTerm={list.text}
          onSearchChange={list.setText}
          filterRole={filters.role}
          onRoleChange={(role) => list.set({ role })}
          filterStatus={filters.status}
          onStatusChange={(status) => list.set({ status })}
          viewMode={viewMode}
          onViewModeChange={setViewMode}
        />

        <FilterChips
          total={meta.total}
          entity={['usuario', 'usuarios']}
          isFetching={isFetching}
          onClearAll={list.clear}
          chips={[
            list.q && { key: 'q', label: 'Búsqueda', value: list.q, onRemove: list.clearText },
            filters.role !== 'Todos' && {
              key: 'role',
              label: 'Rol',
              value: ROLE_OPTIONS.find((r) => r.id === filters.role)?.label ?? filters.role,
              onRemove: () => list.set({ role: '' }),
            },
            filters.status && {
              key: 'status',
              label: 'Estado',
              value: USER_STATUS_OPTIONS.find((o) => o.id === filters.status)?.label ?? filters.status,
              onRemove: () => list.set({ status: '' }),
            },
          ]}
        />

        {/* CONTENIDOS DE VISTAS (Condicional Tabla/Grid) */}
        <div className="w-full mt-2">
          {viewMode === 'table' ? (
            <UsersTable sort={list.sort} emptyState={emptyState}
              selection={selection}
              currentUserId={user?.id}
              users={displayUsers}
              isPending={isPending}
              isFetching={isFetching}
              onAction={handleAction}
              onDelegate={(u) => setDelegate({ open: true, to: u })}
              onHistory={can('read:all', 'Audit') ? (u) => setHistory({ type: 'user', id: u.id, name: u.name }) : undefined}
            />
          ) : (
            <UsersGrid emptyState={emptyState}
              users={displayUsers}
              isPending={isPending}
              isFetching={isFetching}
              onAction={handleAction}
            />
          )}
        </div>
        </>)}
      </div>

      {/* PAGINACIÓN */}
      {!onDelegations && (
        <UsersPagination
          page={page}
          totalPages={meta.totalPages}
          totalItems={meta.total}
          onPageChange={setPage}
        />
      )}

      <DelegateTaskDialog
        open={delegate.open}
        to={delegate.to}
        currentUserId={user?.id}
        onClose={() => setDelegate((d) => ({ ...d, open: false }))}
        onDone={() => list.set({ tab: 'delegations' })}
      />

      {!onDelegations && viewMode === 'table' && (
        <UsersBatchBar selection={selection} canCloseSessions={can('manage:all', 'Session')} />
      )}

      <HistoryDrawer target={history} onClose={() => setHistory(null)} />

      {/* DRAWER LATERAL CONTROLADO PORTAL */}
      <UserDrawer
        isOpen={isDrawerOpen}
        onClose={closeDrawer}
        onSuccess={() => refetch()}
        mode={drawerMode}
        userData={selectedUser}
        currentUserRole={user?.role}
        createMutation={createMutation}
        updateMutation={updateMutation}
        deleteMutation={deleteMutation}
        reactivateMutation={reactivateMutation}
        onDeactivate={deactivateUser}
        onReactivate={reactivateUser}
        resetPasswordMutation={resetPasswordMutation}
      />
    </div>
  )
}
