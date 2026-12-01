import { useWorkingYear } from '@/features/academic-years/hooks/use-working-year'
import { ListChecks } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { AcademicYearsService } from '@/features/academic-years/api/academic-years.service'
import { useTourStore } from '@/features/academic-years/store/use-tour-store'
import { useRouteContext } from '@tanstack/react-router'

/**
 * "Guía de puesta en marcha" en el menú de perfil (dirección y administración):
 * reabre la guía de preparación de la gestión y muestra su avance.
 */
export default function SetupGuideMenuItem({ onSelect }: { onSelect: () => void }) {
  const working = useWorkingYear()
  const wy = working.data
  const selectedYearId = wy && !working.isClosed ? wy.id : null
  const { user } = useRouteContext({ from: '/_authenticated' })
  const { startTour, resetTourForYear } = useTourStore()

  const isDirectorOrAdmin =
    user?.role === 'ADMINISTRADOR' ||
    user?.role === 'SUPER_ADMIN' ||
    user?.role === 'DIRECTOR'

  const { data: wizardData } = useQuery({
    queryKey: ['academicYearSetupWizard', selectedYearId],
    queryFn: () => AcademicYearsService.getReadiness(selectedYearId || undefined),
    staleTime: 30 * 1000,
    enabled: Boolean(isDirectorOrAdmin && selectedYearId),
  })

  // Sin gestión todavía (primer arranque) el botón también se muestra, en 0 %.
  if (!isDirectorOrAdmin || (selectedYearId && !wizardData)) return null

  const percentage = wizardData?.percentage ?? 0
  const isCompleted = percentage === 100

  const handleTriggerTour = () => {
    onSelect()
    resetTourForYear(selectedYearId ?? 'initial-setup')
    if (!selectedYearId) startTour(0)
  }

  return (
    <button
      type="button"
      id="btn-setup-guide"
      onClick={handleTriggerTour}
      className="flex items-center gap-3 px-5 py-4 text-micro font-black uppercase tracking-widest text-uecg-text hover:bg-gray-50 hover:text-uecg-blue transition-colors w-full text-left border-t border-uecg-line cursor-pointer"
    >
      <ListChecks className="w-4 h-4 shrink-0" />
      <span className="flex-1">Guía de puesta en marcha</span>
      <span
        className={`px-1.5 py-0.5 leading-none text-white ${isCompleted ? 'bg-green-600' : 'bg-uecg-blue'}`}
        aria-label={`Avance ${percentage} %`}
      >
        {percentage}%
      </span>
    </button>
  )
}
