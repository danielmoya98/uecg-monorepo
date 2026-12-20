import { KeyRound, Plus } from 'lucide-react'
import { PageHeader, PageHeaderButton } from '@/shared/ui/page-header'
import { Spinner } from '@/shared/ui'

interface UsersHeaderProps {
  onOpenCreate: () => void
  /** En la pestaña «Tareas delegadas», la acción principal es delegar. */
  onDelegate?: () => void
  isFetching?: boolean
  isPending?: boolean
}

export function UsersHeader({
  onOpenCreate,
  onDelegate,
  isFetching = false,
  isPending = false,
}: UsersHeaderProps) {
  return (
    <div className="relative w-full">
      {isFetching && !isPending && (
        <div className="absolute top-0 right-0 flex items-center gap-2 text-uecg-blue text-micro font-bold uppercase tracking-widest bg-blue-50 px-3 py-1.5 animate-pulse rounded-sm z-20 border border-blue-100 shadow-sm">
          <Spinner size="sm" label="" /> Actualizando...
        </div>
      )}

      <PageHeader
        title="Usuarios del Sistema"
        description="Gestión de cuentas, roles de acceso y credenciales de docentes y personal."
      >
        {onDelegate ? (
          <PageHeaderButton onClick={onDelegate} icon={KeyRound} variant="dark" hotkey="N">
            Delegar tarea
          </PageHeaderButton>
        ) : (
        <PageHeaderButton
          id="btn-new-user"
          data-tour="btn-new-user"
          onClick={onOpenCreate}
          icon={Plus}
          variant="dark"
          hotkey="N"
        >
          Nuevo Usuario
        </PageHeaderButton>
        )}
      </PageHeader>
    </div>
  )
}
