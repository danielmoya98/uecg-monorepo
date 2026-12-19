import { collectBatch, fileDay } from '@/shared/lib/batch'
import { roleLabel } from '@/shared/constants/role-labels'
import { UsersService } from '../api/users.service'

export const CREDENTIAL_BATCH_MAX = 40

export interface CredentialTarget {
  id: string
  name: string
  email: string
  role: string
}

/**
 * Credenciales nuevas para varias cuentas en un solo PDF. El sistema no guarda contraseñas
 * legibles: imprimirlas obliga a restablecerlas. `issued` recuerda las ya restablecidas, para
 * que «Reintentar» arme el PDF con ellas en vez de cambiarlas otra vez.
 */
export function credentialsExporter(users: CredentialTarget[]) {
  const issued = new Map<string, string>()
  return async (report?: (done: number, total: number) => void) => {
    const rows = await collectBatch(
      users,
      (u) => u.name,
      async (u) => {
        const known = issued.get(u.id)
        if (known) return known
        const { newPassword } = await UsersService.resetPassword(u.id)
        issued.set(u.id, newPassword)
        return newPassword
      },
      report,
    )
    const { pdf } = await import('@react-pdf/renderer')
    const { CredentialBatchTemplate } = await import('../components/credential-template')
    const items = rows.map(({ item, result }) => ({
      mode: 'reset',
      fullName: item.name,
      role: roleLabel(item.role),
      generatedEmail: item.email,
      generatedPassword: result,
    }))
    const blob = await pdf(<CredentialBatchTemplate items={items} />).toBlob()
    return { blob, fileName: `Credenciales_${items.length}_cuentas_${fileDay()}.pdf` }
  }
}
