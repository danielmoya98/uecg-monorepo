import { ListEmptyState, SwissEmptyState } from '@/shared/ui'
import { useWorkingYear } from '@/features/academic-years/hooks/use-working-year'
import { useRouteContext } from '@tanstack/react-router'

// Hooks Co-localizados
import { useClassroomsData } from '../hooks/use-classrooms-data'

// Componentes Presentacionales
import { ClassroomsHeader } from './classrooms-header'
import { ClassroomsFilters } from './classrooms-filters'
import { ClassroomsTable } from './classrooms-table'
import { ClassroomsGrid } from './classrooms-grid'
import { ClassroomsPagination } from './classrooms-pagination'
import { ClassroomDrawer } from './classroom-drawer'
import { BulkClassroomDrawer } from './bulk-classroom-drawer'

export default function ClassroomsPage() {
  // 1. Inteligencia de Seguridad ABAC (Doble Escudo)
  const { can } = useRouteContext({ from: '/_authenticated' })
  // En una gestión cerrada los cursos son solo de consulta.
  const { isClosed } = useWorkingYear()
  const canManageClassrooms = can('manage:all', 'Classroom') && !isClosed

  // 2. Consumir el Hook Centralizado Co-localizado
  const {
    // Paginación y Filtros
    page,
    sort,
    setPage,
    searchTerm,
    setSearchTerm,
    selectedLevel,
    setSelectedLevel,
    selectedShift,
    setSelectedShift,
    viewMode,
    setViewMode,

    // Cajones (Drawers)
    isDrawerOpen,
    drawerMode,
    selectedClassroom,
    handleAction,
    closeDrawer,
    isBulkDrawerOpen,
    openBulkDrawer,
    closeBulkDrawer,

    // Datos de Servidor
    currentYear,
    institution,
    classrooms,
    meta,
    isPending,
    isFetching,
  } = useClassroomsData()

  // Alerta defensiva si no cuenta con permisos mínimos de lectura (Opcional, pero seguro)
  const canReadClassrooms = can('manage:all', 'Classroom') || can('read:all', 'Classroom')
  if (!canReadClassrooms) {
    return (
      <div className="border border-uecg-line bg-uecg-card w-full min-h-[400px] flex items-center justify-center">
        <SwissEmptyState variant="no-permission" title="Tu rol no tiene acceso a los cursos y paralelos" />
      </div>
    )
  }

  // Estado vacío: «sin resultados» si hay filtros, «sin datos» en el primer uso.
  const emptyState = (
    <ListEmptyState
      entity="cursos"
      filtered={searchTerm.trim() !== '' || selectedLevel !== '' || selectedShift !== ''}
      onClearFilters={() => {
        setSearchTerm('')
        setSelectedLevel('')
        setSelectedShift('')
      }}
      noDataDescription="Esta gestión todavía no tiene cursos y paralelos."
      createAction={canManageClassrooms ? { label: 'Crear curso', onClick: () => handleAction('create') } : undefined}
    />
  )

  return (
    <div className="flex flex-col gap-6 w-full relative animate-in fade-in duration-300 min-h-[calc(100vh-140px)] justify-between pb-8">
      <div className="flex flex-col gap-6 w-full relative">

        {/* Cabecera Brutalista de Aulas */}
        <ClassroomsHeader
          canManageClassrooms={canManageClassrooms}
          currentYearName={currentYear?.name}
          onOpenCreate={() => handleAction('create')}
          onOpenBulkCreate={openBulkDrawer}
          isFetching={isFetching}
          isPending={isPending}
        />

        {/* Barra de Filtros con atajo F */}
        <ClassroomsFilters
          searchTerm={searchTerm}
          onSearchChange={setSearchTerm}
          level={selectedLevel}
          onLevelChange={setSelectedLevel}
          shift={selectedShift}
          onShiftChange={setSelectedShift}
          allowedLevels={institution?.levels || []}
          allowedShifts={institution?.shifts || []}
          viewMode={viewMode}
          onViewModeChange={setViewMode}
        />

        {/* Renderizado de Vistas (Lista / Tarjetas) */}
        <div className="w-full mt-2">
          {viewMode === 'table' ? (
            <ClassroomsTable sort={sort} emptyState={emptyState}
              classrooms={classrooms}
              isPending={isPending}
              isFetching={isFetching}
              currentYearExists={!!currentYear}
              onAction={handleAction}
              canManage={canManageClassrooms}
            />
          ) : (
            <ClassroomsGrid emptyState={emptyState}
              classrooms={classrooms}
              isPending={isPending}
              isFetching={isFetching}
              currentYearExists={!!currentYear}
              onAction={handleAction}
              canManage={canManageClassrooms}
            />
          )}
        </div>
      </div>

      {/* Paginación */}
      <ClassroomsPagination
        page={page}
        totalPages={meta.totalPages}
        totalItems={meta.total}
        onPageChange={setPage}
      />

      {/* Cajón de Aulas (Crear / Editar / Eliminar) */}
      <ClassroomDrawer
        isOpen={isDrawerOpen}
        onClose={closeDrawer}
        mode={drawerMode}
        data={selectedClassroom}
        activeYearId={currentYear?.id}
      />

      {/* Cajón de Creación Masiva */}
      <BulkClassroomDrawer
        isOpen={isBulkDrawerOpen}
        onClose={closeBulkDrawer}
        activeYearId={currentYear?.id}
      />
    </div>
  )
}
