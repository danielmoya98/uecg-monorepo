import { sortRows } from '@/shared/lib/table-sort'
import { useTableSort } from '@/shared/hooks/use-table-sort'
import type { ReactNode } from 'react'
import { Copy, ShieldCheck, Settings2, Trash2 } from 'lucide-react'
import { SwissTableContainer, SwissEmptyState, Skeleton, RowActions, SortTh } from '@/shared/ui'
import type { Role } from '../api/rbac.service'
import type { RoleDrawerMode } from './role-drawer'
import { PROTECTED_ROLES } from '../constants/protected-roles'
import { Tooltip } from '@/shared/ui/tooltip'


/** Columnas por las que se puede ordenar. */
const SORT_COLUMNS = { name: 'Perfil', users: 'Usuarios', permissions: 'Permisos' }

const SORT_KEYS = {
  name: (r: Role) => r.name,
  users: (r: Role) => r._count?.users ?? 0,
  permissions: (r: Role) => r.permissions?.length ?? 0,
}

interface RoleTableProps {
  roles: Role[]
  isPending?: boolean
  onAction: (mode: RoleDrawerMode, role: Role) => void
  /** Estado vacío que arma la página (sin datos o sin resultados con filtros). */
  emptyState?: ReactNode
}

export const RoleTable = ({ roles, isPending = false, onAction, emptyState }: RoleTableProps) => {
  const sort = useTableSort()
  const rows = sortRows(roles, sort.value, SORT_KEYS)

  return (
    <>
      <SwissTableContainer viewId="roles" sort={sort} sortColumns={SORT_COLUMNS} isPending={isPending}>
        <table className="w-full text-left border-collapse min-w-[700px]">
          <thead>
            <tr className="bg-gray-50 dark:bg-uecg-card border-b border-uecg-line">
              <SortTh sort={sort} column="name" className="px-5 py-4 text-micro font-black uppercase tracking-widest text-uecg-gray border-r border-uecg-line">
                Identidad / Perfil
              </SortTh>
              <th className="px-5 py-4 text-micro font-black uppercase tracking-widest text-uecg-gray border-r border-uecg-line">
                Descripción Alcance
              </th>
              <SortTh sort={sort} column="users" className="px-5 py-4 text-micro font-black uppercase tracking-widest text-uecg-gray border-r border-uecg-line text-center w-28">
                Usuarios
              </SortTh>
              <SortTh sort={sort} column="permissions" className="px-5 py-4 text-micro font-black uppercase tracking-widest text-uecg-gray border-r border-uecg-line text-center w-28">
                Permisos
              </SortTh>
              <th className="px-5 py-4 text-micro font-black uppercase tracking-widest text-uecg-gray text-center w-24">
                Operación
              </th>
            </tr>
          </thead>
          <tbody>
            {isPending ? (
              Array.from({ length: 5 }).map((_, i) => (
                <tr key={`role-sk-${i}`} className="border-b border-uecg-line">
                  <td className="px-5 py-4 border-r border-uecg-line flex items-center gap-3.5">
                    <Skeleton className="w-8 h-8 shrink-0" />
                    <Skeleton className="h-4 w-32" />
                  </td>
                  <td className="px-5 py-4 border-r border-uecg-line">
                    <Skeleton className="h-3 w-56" />
                  </td>
                  <td className="px-5 py-4 border-r border-uecg-line text-center">
                    <Skeleton className="h-4 w-6 mx-auto" />
                  </td>
                  <td className="px-5 py-4 border-r border-uecg-line text-center">
                    <Skeleton className="h-4 w-6 mx-auto" />
                  </td>
                  <td className="px-5 py-4 text-center">
                    <Skeleton className="h-4 w-4 mx-auto" />
                  </td>
                </tr>
              ))
            ) : roles.length === 0 ? (
              <tr>
                <td colSpan={5} className="p-0">
                  {emptyState ?? (<SwissEmptyState
                    title="Sin Roles Encontrados"
                    description="No se encontraron roles coincidentes en el sistema."
                  />)}
                </td>
              </tr>
            ) : (
              rows.map((role, index) => {
                const isProtected = PROTECTED_ROLES.includes(role.name)

                return (
                  <tr
                    key={role.id}
                    className="border-b border-uecg-line hover:bg-blue-50/20 dark:hover:bg-uecg-surface/50 transition-colors duration-150 animate-in fade-in slide-in-from-bottom-2 fill-mode-both"
                    style={{ animationDelay: `${index * 30}ms` }}
                  >
                    {/* 1. Perfil / Nombre */}
                    <td className="px-5 py-3.5 border-r border-uecg-line">
                      <div className="flex items-center gap-3.5">
                        <div
                          className="w-8 h-8 bg-uecg-dark text-white flex items-center justify-center font-black text-micro shadow-sm shrink-0"
                          aria-hidden="true"
                        >
                          {role.name.substring(0, 2).toUpperCase()}
                        </div>
                        <span className="font-black uppercase tracking-tight text-xs text-uecg-text">
                          {role.name.replace(/_/g, ' ')}
                        </span>
                        {isProtected && (
                          <Tooltip content={"Perfil institucional protegido contra eliminación"}>
                            <span tabIndex={0}>
                              <ShieldCheck
                                className="w-4 h-4 text-uecg-blue dark:text-blue-400 shrink-0"
                                aria-label="Rol del sistema protegido"
                              />
                            </span>
                          </Tooltip>
                        )}
                      </div>
                    </td>

                    {/* 2. Descripción */}
                    <td className="px-5 py-3.5 border-r border-uecg-line text-micro font-bold text-uecg-gray uppercase tracking-wide leading-relaxed">
                      {role.description || 'Sin descripción establecida.'}
                    </td>

                    {/* 3. Cantidad Usuarios */}
                    <td className="px-5 py-3.5 border-r border-uecg-line text-center font-black text-xs text-uecg-text">
                      {role._count?.users || 0}
                    </td>

                    {/* 4. Cantidad Permisos */}
                    <td className="px-5 py-3.5 border-r border-uecg-line text-center font-black text-xs text-uecg-blue dark:text-blue-400">
                      {role.permissions?.length || 0}
                    </td>

                    {/* 5. Dropdown de Operaciones */}
                    <td className="px-5 py-3.5 text-center">
                      <RowActions
                        name={role.name}
                        primary={[{ label: 'Matriz de permisos', icon: <Settings2 />, onSelect: () => onAction('edit_permissions', role) }]}
                        more={[
                          { label: 'Duplicar', icon: <Copy />, hint: 'Rol nuevo con los mismos permisos', onSelect: () => onAction('duplicate', role) },
                          ...(isProtected
                            ? []
                            : [{ label: 'Eliminar', icon: <Trash2 />, tone: 'danger' as const, onSelect: () => onAction('delete', role) }]),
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

    </>
  )
}

export default RoleTable
