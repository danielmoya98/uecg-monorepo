import { ListEmptyState, SwissEmptyState } from '@/shared/ui'
import { useRouteContext } from '@tanstack/react-router'

import { useUsersData } from '../hooks/use-users-data'
import { UsersHeader } from './users-header'
import UsersFilters from './users-filters'
import UsersTable from './users-table'
import UsersGrid from './users-grid'
import UsersPagination from './users-pagination'
import UserDrawer from './user-drawer'

export default function UsersPage() {
  // 1. Doble Escudo de Seguridad ABAC (Router context)
  const { can, user } = useRouteContext({ from: '/_authenticated' })
  const canManageUsers = can('manage:all', 'User')

  // 2. Consumimos el Hook Co-localizado Autónomo
  const {
    // Filtros y Paginación
    page,
    setPage,
    searchTerm,
    setSearchTerm,
    filterRole,
    setFilterRole,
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
      filtered={searchTerm.trim() !== '' || filterRole !== 'Todos'}
      onClearFilters={() => {
        setSearchTerm('')
        setFilterRole('Todos')
      }}
      createAction={{ label: 'Registrar usuario', onClick: () => handleAction('create') }}
    />
  )

  return (
    <div className="flex flex-col gap-6 w-full relative animate-in fade-in duration-300 min-h-[calc(100vh-140px)] justify-between pb-8">
      <div className="flex flex-col gap-6 w-full relative">

        {/* CABECERA (Brutalismo Suizo) */}
        <UsersHeader
          onOpenCreate={() => handleAction('create')}
          isFetching={isFetching}
          isPending={isPending}
        />

        {/* FILTROS (Buscador, Toggle y Rol Combobox) */}
        <UsersFilters
          searchTerm={searchTerm}
          onSearchChange={setSearchTerm}
          filterRole={filterRole}
          onRoleChange={setFilterRole}
          viewMode={viewMode}
          onViewModeChange={setViewMode}
        />

        {/* CONTENIDOS DE VISTAS (Condicional Tabla/Grid) */}
        <div className="w-full mt-2">
          {viewMode === 'table' ? (
            <UsersTable emptyState={emptyState}
              users={displayUsers}
              isPending={isPending}
              isFetching={isFetching}
              onAction={handleAction}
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
      </div>

      {/* PAGINACIÓN */}
      <UsersPagination
        page={page}
        totalPages={meta.totalPages}
        totalItems={meta.total}
        onPageChange={setPage}
      />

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
