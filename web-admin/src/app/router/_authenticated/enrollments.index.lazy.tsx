import { FilterChips, ListEmptyState } from '@/shared/ui'
import { dayLabel } from '@/shared/lib/bolivia-day'
import { ENROLLMENT_TYPES } from '@/features/enrollments/lib/enrollment-types'
import { useState } from 'react'
import { createLazyFileRoute, useRouteContext } from '@tanstack/react-router'
import { useEnrollmentsData } from '@/features/enrollments/hooks/use-enrollments-data'
import { useEnrollmentActions } from '@/features/enrollments/hooks/use-enrollment-actions'

// Componentes UI de la Feature

import { EnrollmentsHeader } from '@/features/enrollments/components/EnrollmentsHeader'
import EnrollmentsFilters from '@/features/enrollments/components/EnrollmentsFilters'
import EnrollmentsTable from '@/features/enrollments/components/EnrollmentsTable'
import { EnrollmentsBatchBar } from '@/features/enrollments/components/enrollments-batch-bar'
import { useBatchSelection } from '@/shared/hooks'
import EnrollmentsGrid from '@/features/enrollments/components/EnrollmentsGrid'
import EnrollmentsPagination from '@/features/enrollments/components/EnrollmentsPagination'
import ApproveEnrollmentDrawer from '@/features/enrollments/components/ApproveEnrollmentDrawer'

export const Route = createLazyFileRoute('/_authenticated/enrollments/')({
  component: EnrollmentsPage,
})

function EnrollmentsPage() {
  // 1. Obtener ABAC síncronamente desde el contexto del Router
  const { can } = useRouteContext({ from: '/_authenticated' })
  const canReadEnrollments =
    can('read:all', 'Enrollment') ||
    can('read:own', 'Student') ||
    can('manage:all', 'all')
  const canManageEnrollments =
    can('write:any', 'Enrollment') || can('manage:all', 'all')

  // Estado del Toggle de Vista
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table')

  // 2. Inyección de Datos Académicos
  const {
    list,
    enrollments,
    meta,
    isPending,
    isFetching,
    refetch,
  } = useEnrollmentsData(canReadEnrollments)
  const { values: filters, page, setPage } = list
  const selection = useBatchSelection(enrollments)

  // 3. Inyección de Acciones Administrativas
  const {
    isApproveDrawerOpen,
    selectedEnrollmentForApprove,
    generatingPdfId,
    handleOpenApproveDrawer,
    closeApproveDrawer,
    handleReject,
    handleGeneratePdf,
  } = useEnrollmentActions(canManageEnrollments, refetch)

  // 4. Renderizado Orquestado con Cero Lógica Inline

  // Estado vacío: «sin resultados» si hay filtros, «sin datos» en el primer uso.
  const emptyState = (
    <ListEmptyState
      entity="solicitudes de inscripción"
      filtered={list.isFiltered}
      onClearFilters={list.clear}
      createAction={canManageEnrollments ? { label: 'Nueva inscripción', to: '/enrollments/new' } : undefined}
    />
  )

  return (
    <div className="flex flex-col gap-6 w-full relative animate-in fade-in duration-300 min-h-[calc(100vh-140px)]">
      <EnrollmentsHeader

        canManageEnrollments={canManageEnrollments}
        isFetching={isFetching}
        isPending={isPending}
      />

      <EnrollmentsFilters
        searchTerm={list.text}
        onSearchChange={list.setText}
        filterType={filters.type}
        onFilterTypeChange={(type) => list.set({ type })}
        from={filters.from}
        to={filters.to}
        onDatesChange={list.set}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
      />

      <FilterChips
        total={meta.total}
        entity={['solicitud', 'solicitudes']}
        isFetching={isFetching}
        onClearAll={list.clear}
        chips={[
          list.q && { key: 'q', label: 'Búsqueda', value: list.q, onRemove: list.clearText },
          filters.type !== 'TODOS' && {
            key: 'type',
            label: 'Tipo',
            value: ENROLLMENT_TYPES.find((t) => t.id === filters.type)?.label ?? filters.type,
            onRemove: () => list.set({ type: '' }),
          },
          filters.from && { key: 'from', label: 'Desde', value: dayLabel(filters.from), onRemove: () => list.set({ from: '' }) },
          filters.to && { key: 'to', label: 'Hasta', value: dayLabel(filters.to), onRemove: () => list.set({ to: '' }) },
        ]}
      />

      {/* Renderizado condicional de vistas */}
      {viewMode === 'table' ? (
        <EnrollmentsTable emptyState={emptyState}
          selection={canManageEnrollments ? selection : undefined}
          enrollments={enrollments}
          isPending={isPending}
          isFetching={isFetching}
          generatingPdfId={generatingPdfId}
          onPrint={handleGeneratePdf}
          onApprove={handleOpenApproveDrawer}
          onReject={handleReject}
          canManage={canManageEnrollments}
        />
      ) : (
        <EnrollmentsGrid emptyState={emptyState}
          enrollments={enrollments}
          isPending={isPending}
          isFetching={isFetching}
          generatingPdfId={generatingPdfId}
          onPrint={handleGeneratePdf}
          onApprove={handleOpenApproveDrawer}
          onReject={handleReject}
          canManage={canManageEnrollments}
        />
      )}

      {/* Paginación fijada en el fondo */}
      <EnrollmentsPagination
        page={page}
        totalPages={meta.totalPages}
        totalItems={meta.total}
        onPageChange={setPage}
      />

      {canManageEnrollments && viewMode === 'table' && <EnrollmentsBatchBar selection={selection} />}

      {/* Cajón interactivo consolidado en Portal */}
      <ApproveEnrollmentDrawer
        isOpen={isApproveDrawerOpen}
        onClose={closeApproveDrawer}
        enrollment={selectedEnrollmentForApprove}
      />
    </div>
  )
}
