import { GraduationCap, BellDot, Clock, FileDown, FileSpreadsheet, CalendarRange } from 'lucide-react'
import { PageHeader } from '@/shared/ui/page-header'
import { PageHeaderActions, type PageHeaderAction } from '@/shared/ui/page-header-actions'

interface GradesHeaderProps {
  canManageGrades: boolean
  pendingRequestsCount: number
  onOpenRequests: () => void
  onOpenExtensions: () => void
  /** Solo docentes: abre el formulario para pedir prórroga a Dirección */
  onRequestExtension?: () => void
  canExport?: boolean
  isExporting?: boolean
  canExportTrimester?: boolean
  canExportAnnual?: boolean
  onExport?: (type: 'TRIMESTER' | 'ANNUAL') => void
}

export const GradesHeader = ({
  canManageGrades,
  pendingRequestsCount,
  onOpenRequests,
  onOpenExtensions,
  onRequestExtension,
  canExport = false,
  isExporting = false,
  canExportTrimester = false,
  canExportAnnual = false,
  onExport,
}: GradesHeaderProps) => {
  const actions: PageHeaderAction[] = []

  if (canExport && onExport) {
    actions.push({
      key: 'grade-sheet-export',
      label: 'Exportar PDF',
      icon: FileDown,
      isLoading: isExporting,
      items: [
        {
          key: 'export-trimester',
          label: 'Sábana del trimestre',
          icon: FileSpreadsheet,
          hint: canExportTrimester ? 'Notas por dimensión del trimestre elegido' : 'Elige un trimestre primero',
          disabled: !canExportTrimester || isExporting,
          onSelect: () => onExport('TRIMESTER'),
        },
        {
          key: 'export-annual',
          label: 'Resumen anual',
          icon: CalendarRange,
          hint: canExportAnnual ? 'Los 3 trimestres y el promedio anual' : 'Elige un curso primero',
          disabled: !canExportAnnual || isExporting,
          onSelect: () => onExport('ANNUAL'),
        },
      ],
    })
  }

  if (!canManageGrades && onRequestExtension) {
    actions.push({ key: 'request-extension', label: 'Solicitar prórroga', icon: Clock, onClick: onRequestExtension })
  }

  if (canManageGrades) {
    actions.push({ key: 'grade-extensions', label: 'Prórrogas docentes', icon: Clock, onClick: onOpenExtensions })
    // Correcciones que los docentes piden desde la app con el trimestre cerrado.
    actions.push({
      key: 'grade-change-requests',
      label: 'Solicitudes de cambio',
      icon: BellDot,
      variant: 'dark',
      badge: pendingRequestsCount,
      onClick: onOpenRequests,
    })
  }

  return (
    <PageHeader
      breadcrumbs={[
        { label: 'EVALUACIÓN' },
        { label: 'CALIFICACIONES', href: '/grades' },
        { label: 'PLANILLAS TRIMESTRALES', icon: GraduationCap },
      ]}
      title="Planillas de Calificación"
      description="Registro y centralización de calificaciones trimestrales y promedios anuales según Ley 070."
    >
      <PageHeaderActions actions={actions} />
    </PageHeader>
  )
}
