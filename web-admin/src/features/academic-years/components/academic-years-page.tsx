import { useState } from 'react'
import { useRouteContext } from '@tanstack/react-router'
import { toast } from 'sonner'
import type { AcademicYearData } from '../types/academic-years.types'
import {
  AcademicYearsHeader,
  AcademicYearsToolbar,
  AcademicYearsTable,
} from './academic-years-ui'
import AcademicYearDrawer from './academic-year-drawer'
import TrimestersDrawer from './trimesters-drawer'
import HolidaysDrawer from './holidays-drawer'
import SchoolEventsDrawer from './school-events-drawer'
import CalendarSeasonsDrawer from './calendar-seasons-drawer'
import CloneStructureDrawer from './clone-structure-drawer'
import { useAcademicYearsData } from '../hooks/use-academic-years-data'
import { useAcademicYearsDrawers } from '../hooks/use-academic-years-drawers'

import { Button, confirm, ListEmptyState } from '@/shared/ui'
import { useSaveAndClose } from '@/shared/hooks/use-save-feedback'

export default function AcademicYearsPage() {
  const {
    page,
    setPage,
    searchTerm,
    setSearchTerm,
    years,
    meta,
    isLoadingData,
    updateStatus,
    isUpdatingStatus,
    updatingId,
    saveAcademicYear,
    isSaving,
    deleteAcademicYear,
    isDeleting,
  } = useAcademicYearsData()

  const {
    isDrawerOpen,
    drawerMode,
    selectedYear,
    openForm,
    closeForm,
    isTrimestersDrawerOpen,
    openTrimesters,
    closeTrimesters,
  } = useAcademicYearsDrawers()
  const { saved: yearSaved, done: yearSavedDone } = useSaveAndClose(isDrawerOpen, closeForm)

  const [holidaysYear, setHolidaysYear] = useState<AcademicYearData | null>(null)
  const [eventsYear, setEventsYear] = useState<AcademicYearData | null>(null)
  const [seasonsYear, setSeasonsYear] = useState<AcademicYearData | null>(null)
  const [cloneYear, setCloneYear] = useState<AcademicYearData | null>(null)
  const { can } = useRouteContext({ from: '/_authenticated' })
  const canManageSeasons = can('manage:all', 'CalendarSeason')

  // Estado vacío: «sin resultados» si hay búsqueda, «sin datos» en el primer uso.
  const emptyState = (
    <ListEmptyState
      entity="gestiones"
      filtered={searchTerm.trim() !== ''}
      onClearFilters={() => setSearchTerm('')}
      createAction={{ label: 'Crear gestión', onClick: () => openForm('create') }}
    />
  )

  return (
    <div className="flex flex-col gap-6 w-full min-h-[calc(100vh-140px)] justify-between">
      <div className="flex flex-col gap-6 w-full">
        <AcademicYearsHeader onOpenCreate={() => openForm('create')} />

        <AcademicYearsToolbar
          searchTerm={searchTerm}
          onSearchChange={setSearchTerm}
          onResetPage={() => setPage(1)}
        />

        <AcademicYearsTable emptyState={emptyState}
          years={years}
          isLoadingData={isLoadingData}
          onEdit={(y) => openForm('edit', y)}
          onDelete={(y) => openForm('delete', y)}
          onOpenTrimesters={openTrimesters}
          onOpenHolidays={setHolidaysYear}
          onOpenEvents={canManageSeasons ? setEventsYear : undefined}
          onOpenSeasons={setSeasonsYear}
          onOpenClone={can('manage:all', 'AcademicYear') ? setCloneYear : undefined}
          onStatusChange={async (id, status) => {
            // Activar o cerrar una gestión afecta a todo el colegio y no vuelve a planificación.
            const year = years.find((y) => y.id === id)?.year
            const label = year ? `la gestión ${year}` : 'esta gestión'
            const ok = await confirm(
              status === 'ACTIVE'
                ? {
                    title: `¿Activar ${label}?`,
                    consequences: [
                      'Pasa a ser la gestión vigente para todo el personal: asistencia, notas e inscripciones.',
                      'Una gestión activa ya no vuelve a planificación.',
                    ],
                    confirmLabel: year ? `Activar ${year}` : 'Activar gestión',
                  }
                : {
                    title: `¿Cerrar ${label}?`,
                    consequences: [
                      'Deja de admitir asistencia, notas e inscripciones.',
                      'Podrá reactivarse si hace falta.',
                    ],
                    typeToConfirm: year ? String(year) : undefined,
                    confirmLabel: year ? `Cerrar ${year}` : 'Cerrar gestión',
                    tone: 'danger',
                  },
            )
            if (ok) updateStatus({ id, status })
          }}
          isUpdatingStatus={isUpdatingStatus}
          updatingId={updatingId}
        />
      </div>

      {/* Paginación fijada abajo con Estilo Suizo Estricto */}
      <div className="flex justify-between items-center pt-4 border-t border-uecg-line bg-[var(--color-background)] pb-4 mt-auto">
        <span className="text-micro font-bold text-uecg-gray uppercase tracking-widest">
          Mostrando {years.length} de {meta.total} registros
        </span>
        <div className="flex">
          <Button variant="secondary"
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page === 1}
          >
            Anterior
          </Button>
          <span className="px-4 py-2 bg-uecg-blue text-white border border-uecg-blue text-micro font-black uppercase tracking-widest">
            {page} / {meta.totalPages || 1}
          </span>
          <Button variant="secondary"
            onClick={() => setPage((p) => Math.min(meta.totalPages, p + 1))}
            disabled={page >= meta.totalPages}
          >
            Siguiente
          </Button>
        </div>
      </div>

      <AcademicYearDrawer
        isOpen={isDrawerOpen}
        onClose={closeForm}
        saved={yearSaved}
        mode={drawerMode}
        data={selectedYear}
        suggestedYear={
          years && years.length > 0
            ? Math.max(new Date().getFullYear(), ...years.map((y) => y.year + 1))
            : new Date().getFullYear()
        }
        onSubmit={(payload) =>
          saveAcademicYear(
            { id: selectedYear?.id, payload },
            {
              // «✓ Guardado» en el botón y el drawer se cierra solo.
              onSuccess: (year) => {
                yearSavedDone()
                if (selectedYear || meta.total === 0) return
                toast(`¿Preparar la ${year.year} con los cursos de otra gestión?`, {
                  duration: 15_000,
                  action: { label: 'Preparar', onClick: () => setCloneYear(year) },
                })
              },
            }
          )
        }
        onDelete={(id) =>
          deleteAcademicYear(id, {
            onSuccess: () => {
              closeForm()
            },
          })
        }
        isSubmitting={isSaving || isDeleting}
      />
      <HolidaysDrawer
        isOpen={!!holidaysYear}
        onClose={() => setHolidaysYear(null)}
        academicYear={holidaysYear}
      />
      <SchoolEventsDrawer onClose={() => setEventsYear(null)} academicYear={eventsYear} />
      <CloneStructureDrawer target={cloneYear} onClose={() => setCloneYear(null)} />
      <CalendarSeasonsDrawer
        isOpen={!!seasonsYear}
        onClose={() => setSeasonsYear(null)}
        academicYear={seasonsYear}
        canManage={canManageSeasons}
      />
      <TrimestersDrawer
        isOpen={isTrimestersDrawerOpen}
        onClose={closeTrimesters}
        academicYear={selectedYear}
      />
    </div>
  )
}
