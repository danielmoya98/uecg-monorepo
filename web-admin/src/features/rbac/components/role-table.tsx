import { useState, useRef, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { motion } from 'framer-motion'
import { ShieldCheck, MoreVertical, Settings2, Trash2 } from 'lucide-react'
import { SwissTableContainer, SwissEmptyState } from '@/shared/ui'
import type { Role } from '../api/rbac.service'
import type { RoleDrawerMode } from './role-drawer'

export const PROTECTED_ROLES = [
  'SUPER_ADMIN',
  'DIRECTOR',
  'DOCENTE',
  'ADMINISTRATIVO',
  'PADRE',
  'ESTUDIANTE',
]

interface DropdownState {
  id: string
  role: Role
  coords: { top: number; left: number }
}

interface RoleTableProps {
  roles: Role[]
  isPending?: boolean
  onAction: (mode: RoleDrawerMode, role: Role) => void
}

export const RoleTable = ({ roles, isPending = false, onAction }: RoleTableProps) => {
  const [dropdownState, setDropdownState] = useState<DropdownState | null>(null)
  const dropdownRef = useRef<HTMLDivElement>(null)

  // Cerrar al hacer clic fuera del dropdown
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownState(null)
      }
    }
    if (dropdownState) {
      document.addEventListener('mousedown', handleClickOutside)
    }
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [dropdownState])

  // Cerrar al hacer scroll en cualquier contenedor
  useEffect(() => {
    const handleScroll = () => setDropdownState(null)
    window.addEventListener('scroll', handleScroll, true)
    return () => window.removeEventListener('scroll', handleScroll, true)
  }, [])

  // Cerrar con Escape
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDropdownState(null)
      }
    }
    if (dropdownState) {
      document.addEventListener('keydown', handleKeyDown)
    }
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [dropdownState])

  const handleOpenDropdown = (e: React.MouseEvent, role: Role) => {
    e.stopPropagation()
    if (dropdownState?.id === role.id) {
      setDropdownState(null)
      return
    }

    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect()
    const width = 208 // w-52
    setDropdownState({
      id: role.id,
      role,
      coords: {
        top: rect.bottom + window.scrollY + 6,
        left: rect.left + window.scrollX - (width - rect.width),
      },
    })
  }

  return (
    <>
      <SwissTableContainer isPending={isPending}>
        <table className="w-full text-left border-collapse min-w-[700px]">
          <thead>
            <tr className="bg-gray-50 dark:bg-zinc-900 border-b border-uecg-line dark:border-zinc-800">
              <th className="px-5 py-4 text-[10px] font-black uppercase tracking-widest text-uecg-gray dark:text-zinc-400 border-r border-uecg-line dark:border-zinc-800">
                Identidad / Perfil
              </th>
              <th className="px-5 py-4 text-[10px] font-black uppercase tracking-widest text-uecg-gray dark:text-zinc-400 border-r border-uecg-line dark:border-zinc-800">
                Descripción Alcance
              </th>
              <th className="px-5 py-4 text-[10px] font-black uppercase tracking-widest text-uecg-gray dark:text-zinc-400 border-r border-uecg-line dark:border-zinc-800 text-center w-28">
                Usuarios
              </th>
              <th className="px-5 py-4 text-[10px] font-black uppercase tracking-widest text-uecg-gray dark:text-zinc-400 border-r border-uecg-line dark:border-zinc-800 text-center w-28">
                Permisos
              </th>
              <th className="px-5 py-4 text-[10px] font-black uppercase tracking-widest text-uecg-gray dark:text-zinc-400 text-center w-24">
                Operación
              </th>
            </tr>
          </thead>
          <tbody>
            {isPending ? (
              Array.from({ length: 5 }).map((_, i) => (
                <tr key={`role-sk-${i}`} className="border-b border-uecg-line dark:border-zinc-800 animate-pulse">
                  <td className="px-5 py-4 border-r border-uecg-line dark:border-zinc-800 flex items-center gap-3.5">
                    <div className="w-8 h-8 bg-gray-200 dark:bg-zinc-700 shrink-0" />
                    <div className="h-4 w-32 bg-gray-200 dark:bg-zinc-700" />
                  </td>
                  <td className="px-5 py-4 border-r border-uecg-line dark:border-zinc-800">
                    <div className="h-3 w-56 bg-gray-100 dark:bg-zinc-800" />
                  </td>
                  <td className="px-5 py-4 border-r border-uecg-line dark:border-zinc-800 text-center">
                    <div className="h-4 w-6 bg-gray-200 dark:bg-zinc-700 mx-auto" />
                  </td>
                  <td className="px-5 py-4 border-r border-uecg-line dark:border-zinc-800 text-center">
                    <div className="h-4 w-6 bg-gray-200 dark:bg-zinc-700 mx-auto" />
                  </td>
                  <td className="px-5 py-4 text-center">
                    <div className="h-4 w-4 bg-gray-200 dark:bg-zinc-700 mx-auto" />
                  </td>
                </tr>
              ))
            ) : roles.length === 0 ? (
              <tr>
                <td colSpan={5} className="p-0">
                  <SwissEmptyState
                    title="Sin Roles Encontrados"
                    description="No se encontraron roles coincidentes en el sistema."
                  />
                </td>
              </tr>
            ) : (
              roles.map((role, index) => {
                const isProtected = PROTECTED_ROLES.includes(role.name)
                const isDropdownOpen = dropdownState?.id === role.id

                return (
                  <tr
                    key={role.id}
                    className="border-b border-uecg-line dark:border-zinc-800 hover:bg-blue-50/20 dark:hover:bg-zinc-800/50 transition-colors duration-150 animate-in fade-in slide-in-from-bottom-2 fill-mode-both"
                    style={{ animationDelay: `${index * 30}ms` }}
                  >
                    {/* 1. Perfil / Nombre */}
                    <td className="px-5 py-3.5 border-r border-uecg-line dark:border-zinc-800">
                      <div className="flex items-center gap-3.5">
                        <div
                          className="w-8 h-8 bg-uecg-dark text-white flex items-center justify-center font-black text-[10px] shadow-sm shrink-0"
                          aria-hidden="true"
                        >
                          {role.name.substring(0, 2).toUpperCase()}
                        </div>
                        <span className="font-black uppercase tracking-tight text-xs text-uecg-text dark:text-zinc-100">
                          {role.name.replace(/_/g, ' ')}
                        </span>
                        {isProtected && (
                          <span title="Perfil institucional protegido contra eliminación">
                            <ShieldCheck
                              className="w-4 h-4 text-uecg-blue dark:text-blue-400 shrink-0"
                              aria-label="Rol del sistema protegido"
                            />
                          </span>
                        )}
                      </div>
                    </td>

                    {/* 2. Descripción */}
                    <td className="px-5 py-3.5 border-r border-uecg-line dark:border-zinc-800 text-[10px] font-bold text-uecg-gray dark:text-zinc-400 uppercase tracking-wide leading-relaxed">
                      {role.description || 'Sin descripción establecida.'}
                    </td>

                    {/* 3. Cantidad Usuarios */}
                    <td className="px-5 py-3.5 border-r border-uecg-line dark:border-zinc-800 text-center font-black text-xs text-uecg-dark dark:text-zinc-100">
                      {role._count?.users || 0}
                    </td>

                    {/* 4. Cantidad Permisos */}
                    <td className="px-5 py-3.5 border-r border-uecg-line dark:border-zinc-800 text-center font-black text-xs text-uecg-blue dark:text-blue-400">
                      {role.permissions?.length || 0}
                    </td>

                    {/* 5. Dropdown de Operaciones */}
                    <td className="px-5 py-3.5 text-center">
                      <button
                        id={`role-dropdown-trigger-${role.id}`}
                        type="button"
                        onClick={(e) => handleOpenDropdown(e, role)}
                        className={`text-uecg-gray dark:text-zinc-400 hover:text-uecg-blue dark:hover:text-white hover:bg-gray-100 dark:hover:bg-zinc-800 p-2 transition-all cursor-pointer focus:outline-none focus:ring-2 focus:ring-uecg-blue ${
                          isDropdownOpen ? 'bg-gray-100 dark:bg-zinc-800 text-uecg-blue' : ''
                        }`}
                        aria-haspopup="true"
                        aria-expanded={isDropdownOpen}
                        aria-label={`Acciones operativas para el rol ${role.name}`}
                      >
                        <MoreVertical className="w-4 h-4 mx-auto" />
                      </button>
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </SwissTableContainer>

      {/* PORTAL PARA ACCIONES: RENDERIZADO EN EL BODY PARA EVITAR CORTES POR OVERFLOW */}
      {dropdownState &&
        createPortal(
          <motion.div
            ref={dropdownRef}
            role="menu"
            aria-labelledby={`role-dropdown-trigger-${dropdownState.id}`}
            initial={{ opacity: 0, scale: 0.96, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.12, ease: 'easeOut' }}
            style={{
              position: 'absolute',
              top: `${dropdownState.coords.top}px`,
              left: `${dropdownState.coords.left}px`,
            }}
            className="w-52 bg-white dark:bg-zinc-900 border border-uecg-line dark:border-zinc-700 shadow-2xl z-[99999] flex flex-col py-1 text-left"
          >
            <div className="px-3.5 py-2 border-b border-uecg-line dark:border-zinc-800 bg-gray-50 dark:bg-zinc-800/50">
              <span className="text-[9px] font-black uppercase tracking-widest text-uecg-gray dark:text-zinc-400">
                Operaciones ABAC
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                const r = dropdownState.role
                setDropdownState(null)
                onAction('edit_permissions', r)
              }}
              className="flex items-center gap-2.5 px-3.5 py-3 text-[9px] font-black uppercase tracking-widest hover:bg-uecg-blue hover:text-white dark:hover:bg-blue-600 transition-all text-uecg-dark dark:text-zinc-200 cursor-pointer text-left focus:bg-uecg-blue focus:text-white outline-none w-full"
              role="menuitem"
            >
              <Settings2 className="w-3.5 h-3.5 text-uecg-blue dark:text-blue-400 group-hover:text-white" />
              Matriz de Permisos
            </button>

            <button
              type="button"
              onClick={() => {
                const r = dropdownState.role
                setDropdownState(null)
                onAction('delete', r)
              }}
              disabled={PROTECTED_ROLES.includes(dropdownState.role.name)}
              className="flex items-center gap-2.5 px-3.5 py-3 text-[9px] font-black uppercase tracking-widest text-red-600 hover:bg-red-600 hover:text-white transition-all border-t border-uecg-line dark:border-zinc-800 disabled:opacity-35 disabled:hover:bg-transparent disabled:hover:text-red-600 disabled:cursor-not-allowed cursor-pointer text-left focus:bg-red-600 focus:text-white outline-none w-full"
              role="menuitem"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Eliminar Rol
            </button>
          </motion.div>,
          document.body
        )}
    </>
  )
}

export default RoleTable
