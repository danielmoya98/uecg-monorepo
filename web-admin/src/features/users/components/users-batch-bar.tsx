import { useQueryClient } from '@tanstack/react-query'
import { KeyRound, LogOut, PowerOff, UserCheck } from 'lucide-react'
import { confirm, SwissBatchActionBar } from '@/shared/ui'
import { useBatchBusy, type BatchSelection } from '@/shared/hooks'
import { BatchSkip, capBatch, plural, runBatch } from '@/shared/lib/batch'
import { exportPdf } from '@/shared/lib/downloads'
import { SessionsService } from '@/features/sessions/api/sessions.service'
import { UsersService } from '../api/users.service'
import { CREDENTIAL_BATCH_MAX, credentialsExporter } from '../lib/export-credentials-batch'
import type { DisplayUser } from './users-grid'

interface Props {
  selection: BatchSelection<DisplayUser>
  /** Solo quien administra sesiones puede cerrarlas. */
  canCloseSessions: boolean
}

const accounts = (n: number) => plural(n, 'cuenta', 'cuentas')

/**
 * Da de baja una cuenta solo si nada queda huérfano: los cursos a cargo hay que traspasarlos,
 * y eso se decide persona por persona en su cajón.
 */
async function deactivate(user: DisplayUser) {
  const duties = await UsersService.getResponsibilities(user.id)
  if (duties.isDirectorTitular) throw new BatchSkip('ocupa la dirección titular; usa el menú de su fila')
  if (duties.assignments.length || duties.advisorOf.length || duties.activeSubstitutions) {
    throw new BatchSkip('con cursos a cargo; usa el menú de su fila para traspasarlos')
  }
  return UsersService.delete(user.id)
}

/** Acciones en lote de Usuarios. */
export function UsersBatchBar({ selection, canCloseSessions }: Props) {
  const queryClient = useQueryClient()
  const [busy, during] = useBatchBusy()
  const selected = selection.selectedItems
  const active = selected.filter((u) => u.status === 'Activo')
  const inactive = selected.filter((u) => u.status !== 'Activo')
  const mixed = active.length > 0 && inactive.length > 0
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['users'] })

  /** Lo hecho sale de la selección; lo que falló queda elegido. */
  const finish = (processed: DisplayUser[], failed: { item: DisplayUser }[]) => {
    const failedIds = failed.map((f) => f.item.id)
    selection.deselect(processed.map((u) => u.id).filter((id) => !failedIds.includes(id)))
  }

  // Reversible: sin confirmación y con «Deshacer» (DECISIONES_UX §2.2).
  const setActive = (users: DisplayUser[], on: boolean) =>
    during(async () => {
      const { failed } = await runBatch({
        items: users,
        nameOf: (u) => u.name,
        progress: on ? 'Reactivando cuentas' : 'Desactivando cuentas',
        success: (n) => `${accounts(n)} ${on ? 'reactivada' : 'desactivada'}${n === 1 ? '' : 's'}`,
        description: on ? undefined : 'Sus sesiones se cerraron y ya no pueden ingresar.',
        run: (u): Promise<unknown> => (on ? UsersService.reactivate(u.id) : deactivate(u)),
        undo: (u) => (on ? UsersService.delete(u.id) : UsersService.reactivate(u.id)),
        refresh,
      })
      finish(users, failed)
    })

  const closeSessions = async () => {
    const ok = await confirm({
      title: `¿Cerrar todas las sesiones de ${accounts(active.length)}?`,
      consequences: [
        'Tendrán que volver a ingresar en cada dispositivo, en menos de un minuto.',
        'Lo que estén escribiendo sin guardar se puede perder.',
        'Queda registrado en la auditoría.',
      ],
      confirmLabel: 'Cerrar sesiones',
      tone: 'danger',
    })
    if (!ok) return
    await during(async () => {
      const { failed } = await runBatch({
        items: active,
        nameOf: (u) => u.name,
        progress: 'Cerrando sesiones',
        success: (n) => `Sesiones cerradas en ${accounts(n)}`,
        run: (u) => SessionsService.revokeAllOfUser(u.id),
        refresh: () => queryClient.invalidateQueries({ queryKey: ['admin-sessions'] }),
      })
      finish(active, failed)
    })
  }

  const printCredentials = async () => {
    const users = capBatch(active, CREDENTIAL_BATCH_MAX)
    const ok = await confirm({
      title: `¿Restablecer e imprimir ${plural(users.length, 'credencial', 'credenciales')}?`,
      consequences: [
        'Cada cuenta recibe una contraseña temporal nueva: la que usan ahora deja de servir.',
        'Se cierran sus sesiones y deberán cambiar la contraseña al ingresar.',
        'Las contraseñas solo salen en este PDF: imprímelo o guárdalo antes de salir.',
      ],
      confirmLabel: 'Restablecer e imprimir',
      tone: 'danger',
    })
    if (!ok) return
    await during(async () => {
      const done = await exportPdf({
        title: `Credenciales · ${accounts(users.length)}`,
        errorMessage: 'No se pudieron generar las credenciales.',
        run: credentialsExporter(users),
      })
      if (done) selection.clearSelection()
    })
  }

  const count = (label: string, n: number) => (mixed ? `${label} (${n})` : label)
  return (
    <SwissBatchActionBar
      selectedCount={selection.selectedCount}
      hiddenCount={selection.hiddenCount}
      entity={['usuario', 'usuarios']}
      onClear={selection.clearSelection}
      busy={busy}
      actions={[
        inactive.length > 0 && { label: count('Reactivar', inactive.length), icon: UserCheck, variant: 'primary', onClick: () => void setActive(inactive, true) },
        active.length > 0 && { label: count('Imprimir credenciales', active.length), icon: KeyRound, onClick: () => void printCredentials() },
        active.length > 0 && canCloseSessions && { label: count('Cerrar sesiones', active.length), icon: LogOut, onClick: () => void closeSessions() },
        active.length > 0 && { label: count('Desactivar', active.length), icon: PowerOff, variant: 'danger', onClick: () => void setActive(active, false) },
      ]}
    />
  )
}
