import type { ReactNode } from 'react'
import type { TableSort } from '@/shared/lib/table-sort'
import { Edit, History, Key, KeyRound, PowerOff, UserCheck } from 'lucide-react'
import { SwissTableContainer, SwissEmptyState, Skeleton, SelectBox, RowActions, SortTh } from '@/shared/ui'
import type { BatchSelection } from '@/shared/hooks'
import type { DisplayUser } from './users-grid'
import type { DrawerMode } from '../hooks/use-users-data'
import { canReceiveTasks } from '@/features/delegations/lib/delegation-rules'
import { roleLabel } from '@/shared/constants/role-labels'

/** Columnas por las que se puede ordenar. */
const SORT_COLUMNS = { name: 'Nombre', email: 'Correo', role: 'Rol', status: 'Estado' }

interface UsersTableProps {
  users: DisplayUser[]
  isPending: boolean
  isFetching: boolean
  onAction: (action: DrawerMode, user: DisplayUser) => void
  /** Abre «Delegar tarea» para esa persona. */
  onDelegate?: (user: DisplayUser) => void
  /** Abre el historial de cambios de la cuenta (solo quien lee Auditoría). */
  onHistory?: (user: DisplayUser) => void
  /** Selección para las acciones en lote. */
  selection: BatchSelection<DisplayUser>
  /** Cuenta propia: no se puede elegir para un lote. */
  currentUserId?: string
  /** Estado vacío que arma la página (sin datos o sin resultados con filtros). */
  emptyState?: ReactNode
  /** Orden elegido: la lista llega ordenada de la API. */
  sort?: TableSort
}

export default function UsersTable({ users, isPending, isFetching, onAction, onDelegate, onHistory, selection, currentUserId, emptyState, sort }: UsersTableProps) {
  const getInitials = (name: string) => {
    const parts = name.trim().split(' ')
    if (parts.length >= 2) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
    return name.substring(0, 2).toUpperCase()
  }

  const getAvatarBg = (role: string, status: string) => {
    if (status === 'Inactivo') return 'bg-gray-300 dark:bg-uecg-line-strong text-gray-500 dark:text-uecg-gray'
    if (['SUPER_ADMIN', 'DIRECTOR', 'ADMIN'].includes(role)) return 'bg-uecg-dark text-white'
    if (role === 'SECRETARIA') return 'bg-sky-600 text-white'
    if (role === 'REGENTE') return 'bg-purple-600 text-white'
    if (role === 'PADRE') return 'bg-amber-600 text-white'
    if (role === 'ESTUDIANTE') return 'bg-emerald-600 text-white'
    return 'bg-uecg-blue text-white'
  }

  return (
    <SwissTableContainer viewId="users" sort={sort} sortColumns={SORT_COLUMNS} isFetching={isFetching} isPending={isPending}>
      <table className="w-full text-left border-collapse min-w-[800px]">
        <thead className="sticky top-0 z-20 bg-gray-50 dark:bg-uecg-card border-b border-uecg-line shadow-sm">
          <tr className="bg-gray-50 dark:bg-uecg-card border-b border-uecg-line">
            <th className="px-3 py-3.5 border-r border-uecg-line text-center w-10 bg-gray-50 dark:bg-uecg-card">
              <SelectBox
                label="Seleccionar a todos los de esta página"
                checked={selection.isAllSelected}
                indeterminate={selection.isIndeterminate}
                onToggle={selection.toggleSelectAll}
              />
            </th>
            <SortTh sort={sort} column="name" className="px-5 py-3.5 text-micro font-black uppercase tracking-widest text-uecg-gray border-r border-uecg-line bg-gray-50 dark:bg-uecg-card">
              Nombre / Usuario
            </SortTh>
            <SortTh sort={sort} column="email" className="px-5 py-3.5 text-micro font-black uppercase tracking-widest text-uecg-gray border-r border-uecg-line bg-gray-50 dark:bg-uecg-card">
              Correo Institucional
            </SortTh>
            <SortTh sort={sort} column="role" className="px-5 py-3.5 text-micro font-black uppercase tracking-widest text-uecg-gray border-r border-uecg-line w-40 text-center bg-gray-50 dark:bg-uecg-card">
              Rol
            </SortTh>
            <SortTh sort={sort} column="status" className="px-5 py-3.5 text-micro font-black uppercase tracking-widest text-uecg-gray border-r border-uecg-line w-36 text-center bg-gray-50 dark:bg-uecg-card">
              Estado
            </SortTh>
            <th className="px-5 py-3.5 text-micro font-black uppercase tracking-widest text-uecg-gray text-center w-24 bg-gray-50 dark:bg-uecg-card">
              Operación
            </th>
          </tr>
        </thead>
        <tbody>
          {isPending ? (
            Array.from({ length: 5 }).map((_, i) => (
              <tr key={`skeleton-user-${i}`} className="border-b border-uecg-line">
                <td className="px-3 py-4 border-r border-uecg-line text-center">
                  <Skeleton className="w-4 h-4 mx-auto" />
                </td>
                <td className="px-5 py-4 border-r border-uecg-line flex items-center gap-3.5">
                  <Skeleton className="w-8 h-8 shrink-0" />
                  <Skeleton className="h-3 w-40" />
                </td>
                <td className="px-5 py-4 border-r border-uecg-line">
                  <Skeleton className="h-3 w-48" />
                </td>
                <td className="px-5 py-4 border-r border-uecg-line">
                  <Skeleton className="h-5 w-24 mx-auto" />
                </td>
                <td className="px-5 py-4 border-r border-uecg-line">
                  <Skeleton className="h-5 w-20 mx-auto" />
                </td>
                <td className="px-5 py-4">
                  <Skeleton className="h-4 w-4 mx-auto" />
                </td>
              </tr>
            ))
          ) : users.length === 0 ? (
            <tr>
              <td colSpan={6} className="p-0">
                {emptyState ?? (<SwissEmptyState
                  title="Sin coincidencias"
                  description="No se hallaron usuarios para los filtros seleccionados."
                />)}
              </td>
            </tr>
          ) : (
            users.map((user, index) => {
              const isSelected = selection.isSelected(user.id)
              const isActive = user.status === 'Activo'

              return (
                <tr
                  key={user.id}
                  className={`border-b border-uecg-line hover:bg-blue-50/20 dark:hover:bg-uecg-surface/40 transition-colors duration-150 animate-in fade-in slide-in-from-bottom-2 fill-mode-both ${
                    isSelected
                      ? 'bg-blue-50/30 dark:bg-blue-950/20'
                      : !isActive
                      ? 'bg-red-50/10 dark:bg-red-950/10 opacity-90'
                      : ''
                  }`}
                  style={{ animationDelay: `${index * 25}ms` }}
                >
                  {/* Checkbox */}
                  <td className="px-3 py-3.5 border-r border-uecg-line text-center w-10">
                    <SelectBox
                      label={`Seleccionar a ${user.name}`}
                      checked={isSelected}
                      onToggle={() => selection.toggleSelect(user.id)}
                      disabled={user.id === currentUserId}
                      disabledReason="es tu propia cuenta"
                    />
                  </td>

                  {/* 1. Nombre / Avatar */}
                  <td className="px-5 py-3.5 border-r border-uecg-line">
                    <div className="flex items-center gap-3.5">
                      <div
                        className={`w-8 h-8 flex items-center justify-center font-black text-micro shadow-sm shrink-0 ${getAvatarBg(
                          user.role,
                          user.status
                        )}`}
                        aria-hidden="true"
                      >
                        {getInitials(user.name)}
                      </div>
                      <span
                        className={`font-black uppercase tracking-tight text-xs ${
                          isActive
                            ? 'text-uecg-text'
                            : 'text-uecg-gray line-through'
                        }`}
                      >
                        {user.name}
                      </span>
                    </div>
                  </td>

                  {/* 2. Correo */}
                  <td
                    className={`px-5 py-3.5 border-r border-uecg-line text-caption tabular-nums tracking-wide ${
                      isActive ? 'text-uecg-text' : 'text-gray-400 dark:text-uecg-gray'
                    }`}
                  >
                    {user.email}
                  </td>

                  {/* 3. Rol */}
                  <td className="px-5 py-3.5 border-r border-uecg-line text-center">
                    <span
                      className={`text-micro font-black uppercase tracking-widest px-2.5 py-1 border inline-block ${
                        isActive
                          ? ['SUPER_ADMIN', 'DIRECTOR', 'ADMIN'].includes(user.role)
                            ? 'bg-uecg-dark text-white border-uecg-dark'
                            : user.role === 'SECRETARIA'
                            ? 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/40 dark:text-sky-400 dark:border-sky-800'
                            : user.role === 'REGENTE'
                            ? 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-400 dark:border-purple-800'
                            : user.role === 'PADRE'
                            ? 'bg-yellow-50 text-yellow-700 border-yellow-200 dark:bg-yellow-950/40 dark:text-yellow-400 dark:border-yellow-800'
                            : user.role === 'ESTUDIANTE'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800'
                            : 'bg-blue-50 text-uecg-blue border-blue-100 dark:bg-blue-950/40 dark:text-blue-400 dark:border-blue-800'
                          : 'bg-gray-200 dark:bg-uecg-surface text-gray-500 dark:text-uecg-gray border-gray-300 dark:border-uecg-line-strong'
                      }`}
                    >
                      {roleLabel(user.role)}
                    </span>
                  </td>

                  {/* 4. Estado */}
                  <td className="px-5 py-3.5 border-r border-uecg-line text-center">
                    <span
                      className={`text-micro font-black uppercase tracking-widest px-2.5 py-1 border inline-block ${
                        isActive
                          ? 'bg-green-50 text-green-700 border-green-200 dark:bg-green-950/40 dark:text-green-400 dark:border-green-800'
                          : 'bg-red-50 text-red-600 border-red-100 dark:bg-red-950/40 dark:text-red-400 dark:border-red-800'
                      }`}
                    >
                      {user.status}
                    </span>
                  </td>

                  {/* 5. Acciones */}
                  <td className="px-5 py-3.5 text-center">
                    <RowActions
                      name={user.name}
                      menuLabel={`Acciones para ${user.name}`}
                      menuTitle="Operaciones de la cuenta"
                      primary={[{ label: 'Editar perfil', icon: <Edit />, onSelect: () => onAction('edit', user) }]}
                      more={[
                        { label: 'Nueva contraseña', icon: <Key />, onSelect: () => onAction('reset', user) },
                        ...(onHistory ? [{ label: 'Historial de cambios', icon: <History />, onSelect: () => onHistory(user) }] : []),
                        ...(onDelegate && isActive && user.id !== currentUserId && canReceiveTasks(user.role)
                          ? [{ label: 'Delegar tarea', icon: <KeyRound />, onSelect: () => onDelegate(user) }]
                          : []),
                        user.status === 'Activo'
                          ? { label: 'Inactivar cuenta', icon: <PowerOff />, tone: 'danger', separatorBefore: true, onSelect: () => onAction('delete', user) }
                          : { label: 'Reactivar cuenta', icon: <UserCheck />, separatorBefore: true, onSelect: () => onAction('reactivate', user) },
                      ]}
                    />
                  </td>
                </tr>
              )
            })
          )}
        </tbody>
      </table>
    </SwissTableContainer>
  )
}
