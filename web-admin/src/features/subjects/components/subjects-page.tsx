import { useRouteContext } from '@tanstack/react-router'
import { useSubjectsData } from '../hooks/use-subjects-data'
import { SubjectsHeader } from './subjects-header'
import SubjectsFilters from './subjects-filters'
import SubjectsTable from './subjects-table'
import SubjectsGrid from './subjects-grid'
import SubjectsPagination from './subjects-pagination'
import SubjectDrawer from './subject-drawer'
import { Spinner, ListEmptyState, SwissEmptyState } from '@/shared/ui'

export default function SubjectsPage() {
  // 1. Doble Escudo de Seguridad ABAC (Router Context)
  const { can } = useRouteContext({ from: '/_authenticated' })
  const canManageSubjects = can('manage:all', 'Subject') || can('manage:all', 'all')
  const canReadSubjects = can('manage:all', 'Subject') || can('read:all', 'Subject') || can('manage:all', 'all')

  // 2. Consumimos el Hook Co-localizado Autónomo
  const {
    page,
    sort,
    setPage,
    searchTerm,
    setSearchTerm,
    selectedLevel,
    setSelectedLevel,
    selectedStatus,
    setSelectedStatus,
    viewMode,
    setViewMode,
    allowedLevels,

    isDrawerOpen,
    subjectSaved,
    drawerMode,
    selectedSubject,
    handleAction,
    closeDrawer,

    subjects,
    meta,
    isPending,
    isFetching,

    createMutation,
    updateMutation,
    toggleStatusMutation,
    deleteMutation,
  } = useSubjectsData()

  // Guard de acceso restringido en UI en caso de bypass del router
  if (!canReadSubjects) {
    return (
      <div className="border border-uecg-line bg-uecg-card w-full min-h-[400px] flex items-center justify-center">
        <SwissEmptyState variant="no-permission" title="Tu rol no tiene acceso al catálogo de materias" />
      </div>
    )
  }

  // Estado vacío: «sin resultados» si hay filtros, «sin datos» en el primer uso.
  const emptyState = (
    <ListEmptyState
      entity="materias"
      filtered={searchTerm.trim() !== '' || selectedLevel !== '' || selectedStatus !== 'all'}
      onClearFilters={() => {
        setSearchTerm('')
        setSelectedLevel('')
        setSelectedStatus('all')
      }}
      createAction={canManageSubjects ? { label: 'Crear materia', onClick: () => handleAction('create') } : undefined}
    />
  )

  return (
    <div className="flex flex-col gap-6 w-full relative animate-in fade-in duration-300 min-h-[calc(100vh-140px)] justify-between pb-8">
      <div className="flex flex-col gap-6 w-full relative">

        {/* Indicador de carga sutil para actualizaciones en segundo plano */}
        {isFetching && !isPending && (
          <div className="absolute top-0 right-0 flex items-center gap-2 text-uecg-blue text-micro font-bold uppercase tracking-widest bg-blue-50 px-3 py-1.5 animate-pulse rounded-sm z-10 border border-blue-100 shadow-sm">
            <Spinner size="sm" label="" /> Actualizando...
          </div>
        )}

        {/* CABECERA (Brutalismo Suizo) */}
        <SubjectsHeader
          canManageSubjects={canManageSubjects}
          onOpenCreate={() => handleAction('create')}
          isFetching={isFetching}
          isPending={isPending}
        />

        {/* FILTROS (Buscador, Toggle y Niveles Suiza) */}
        <SubjectsFilters
          searchTerm={searchTerm}
          onSearchChange={setSearchTerm}
          selectedLevel={selectedLevel}
          onLevelChange={setSelectedLevel}
          selectedStatus={selectedStatus}
          onStatusChange={setSelectedStatus}
          allowedLevels={allowedLevels}
          viewMode={viewMode}
          onViewModeChange={setViewMode}
        />

        {/* CONTENIDOS DE LAS VISTAS (Condicional Tabla/Grid) */}
        <div className="w-full mt-2">
          {viewMode === 'table' ? (
            <SubjectsTable sort={sort} emptyState={emptyState}
              subjects={subjects}
              isPending={isPending}
              isFetching={isFetching}
              onAction={handleAction}
              onToggleStatus={(subj) =>
                toggleStatusMutation.mutate({
                  id: subj.id,
                  isActive: !subj.isActive,
                })
              }
              canManage={canManageSubjects}
            />
          ) : (
            <SubjectsGrid emptyState={emptyState}
              subjects={subjects}
              isPending={isPending}
              isFetching={isFetching}
              onAction={handleAction}
              canManage={canManageSubjects}
            />
          )}
        </div>
      </div>

      {/* PAGINACIÓN */}
      <SubjectsPagination
        page={page}
        totalPages={meta.totalPages}
        totalItems={meta.total}
        onPageChange={setPage}
      />

      {/* CAJÓN LATERAL PORTAL */}
      <SubjectDrawer
        isOpen={isDrawerOpen}
        onClose={closeDrawer}
        mode={drawerMode}
        subjectData={selectedSubject}
        allowedLevels={allowedLevels}
        createMutation={createMutation}
        updateMutation={updateMutation}
        deleteMutation={deleteMutation}
        saved={subjectSaved}
      />
    </div>
  )
}
