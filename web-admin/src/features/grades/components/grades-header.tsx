import { GraduationCap, BellDot, Clock } from 'lucide-react'
import { PageHeader, PageHeaderButton } from '@/shared/ui/page-header'

interface GradesHeaderProps {
  canManageGrades: boolean
  pendingRequestsCount: number
  onOpenRequests: () => void
  onOpenExtensions: () => void
}

export const GradesHeader = ({
  canManageGrades,
  pendingRequestsCount,
  onOpenRequests,
  onOpenExtensions,
}: GradesHeaderProps) => (
  <PageHeader
    breadcrumbs={[
      { label: 'EVALUACIÓN' },
      { label: 'CALIFICACIONES', href: '/grades' },
      { label: 'PLANILLAS TRIMESTRALES', icon: GraduationCap },
    ]}
    title="Planillas de Calificación"
    description="Registro y centralización de calificaciones trimestrales y promedios anuales según Ley 070."
  >
    {canManageGrades && (
      <div className="flex items-center gap-3">
        <PageHeaderButton
          id="btn-grade-extensions"
          onClick={onOpenExtensions}
          icon={Clock}
          variant="secondary"
        >
          Prórrogas Docentes
        </PageHeaderButton>

        <div className="relative">
          <PageHeaderButton
            id="btn-grade-change-requests"
            data-tour="btn-grade-change-requests"
            onClick={onOpenRequests}
            icon={BellDot}
            variant="dark"
            hotkey="S"
          >
            Solicitudes de Cambio
          </PageHeaderButton>
          {pendingRequestsCount > 0 && (
            <span className="absolute -top-2 -right-2 bg-red-600 text-white font-black text-[10px] w-6 h-6 flex items-center justify-center border-2 border-white shadow-md animate-pulse">
              {pendingRequestsCount}
            </span>
          )}
        </div>
      </div>
    )}
  </PageHeader>
)

