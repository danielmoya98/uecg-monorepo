import { BookMarked, Plus } from 'lucide-react'
import { PageHeader, PageHeaderButton } from '@/shared/ui/page-header'
import { Spinner } from '@/shared/ui'

interface SubjectsHeaderProps {
  canManageSubjects: boolean
  onOpenCreate: () => void
  isFetching?: boolean
  isPending?: boolean
}

export const SubjectsHeader = ({
  canManageSubjects,
  onOpenCreate,
  isFetching = false,
  isPending = false,
}: SubjectsHeaderProps) => {
  return (
    <div className="relative w-full">
      {isFetching && !isPending && (
        <div className="absolute top-0 right-0 flex items-center gap-2 text-uecg-blue text-micro font-bold uppercase tracking-widest bg-blue-50 border border-blue-100 px-3 py-1.5 animate-pulse z-20 shadow-sm">
          <Spinner size="sm" label="" /> Actualizando Catálogo...
        </div>
      )}

      <PageHeader
        breadcrumbs={[
          { label: 'ADMINISTRACIÓN' },
          { label: 'PLAN DE ESTUDIOS', href: '/subjects' },
          { label: 'CATÁLOGO DE MATERIAS', icon: BookMarked },
        ]}
        title="Materias y Asignaturas"
        description="Malla curricular institucional, códigos oficiales y áreas del conocimiento."
      >
        {canManageSubjects && (
          <PageHeaderButton
            id="btn-new-subject"
            data-tour="btn-new-subject"
            onClick={onOpenCreate}
            icon={Plus}
            variant="dark"
            hotkey="N"
          >
            Nueva Materia
          </PageHeaderButton>
        )}
      </PageHeader>
    </div>
  )
}
