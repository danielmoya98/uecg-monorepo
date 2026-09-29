import { Loader2, ShieldAlert, Save, Check, ShieldCheck, Lock } from 'lucide-react'
import { useRbacMatrix } from '../hooks/use-rbac-matrix'
import { PROTECTED_ROLES } from './role-table'

export function RbacMatrix() {
  const {
    roles,
    isLoading,
    selectedRoleId,
    setSelectedRoleId,
    selectedRole,
    localPermissions,
    groupedPermissions,
    togglePermission,
    saveMatrix,
    isSaving,
  } = useRbacMatrix()

  if (isLoading) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex h-64 flex-col items-center justify-center font-mono text-xs uppercase tracking-[0.2em] text-uecg-dark dark:text-zinc-200 animate-in fade-in duration-200"
      >
        <Loader2 className="mb-4 h-8 w-8 animate-spin text-uecg-blue" />
        Analizando Matriz de Políticas y Permisos ABAC...
      </div>
    )
  }

  const isSuperAdminRole = selectedRole?.name === 'SUPER_ADMIN'
  const isProtectedRole = selectedRole ? PROTECTED_ROLES.includes(selectedRole.name) : false

  return (
    <div className="flex flex-col lg:flex-row gap-6 w-full animate-in fade-in duration-200">
      {/* 1. SECCIÓN IZQUIERDA: LISTA DE ENTIDADES / ROLES (Master) */}
      <aside className="w-full lg:w-80 flex flex-col shrink-0">
        <div className="mb-4 border-b border-uecg-line dark:border-zinc-800 pb-3">
          <span className="text-[9px] font-black uppercase tracking-widest text-uecg-blue dark:text-blue-400 block mb-1">
            CONTROL DE ACCESO (ABAC)
          </span>
          <h2 className="text-xl font-black uppercase tracking-tight text-uecg-dark dark:text-zinc-100">
            Perfiles del Sistema
          </h2>
          <p className="text-[10px] uppercase tracking-wider font-bold text-uecg-gray dark:text-zinc-400 mt-1">
            Seleccione un rol para auditar o ajustar privilegios
          </p>
        </div>

        <nav aria-label="Perfiles del sistema" className="w-full">
          <ul role="list" className="flex flex-col gap-2 w-full">
            {roles.map((role) => {
              const isSelected = selectedRoleId === role.id
              const isProtected = PROTECTED_ROLES.includes(role.name)
              const permCount = role.permissions.length

              return (
                <li key={role.id} className="w-full">
                  <button
                    type="button"
                    onClick={() => setSelectedRoleId(role.id)}
                    className={`text-left p-3.5 border transition-all duration-150 w-full cursor-pointer flex items-center justify-between outline-none ${
                      isSelected
                        ? 'bg-uecg-dark text-white border-uecg-dark shadow-sm dark:bg-zinc-800 dark:border-zinc-700'
                        : 'bg-white dark:bg-zinc-900 text-uecg-dark dark:text-zinc-200 border-uecg-line dark:border-zinc-800 hover:border-uecg-dark hover:bg-gray-50 dark:hover:bg-zinc-800'
                    }`}
                    aria-current={isSelected ? 'true' : undefined}
                    aria-label={`Ver permisos del perfil ${role.name}`}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-7 h-7 flex items-center justify-center font-black text-[10px] shrink-0 ${
                          isSelected
                            ? 'bg-white text-uecg-dark'
                            : 'bg-uecg-dark text-white dark:bg-zinc-700'
                        }`}
                      >
                        {role.name.substring(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <div className="text-xs font-black uppercase tracking-tight flex items-center gap-1.5">
                          {role.name.replace(/_/g, ' ')}
                          {isProtected && (
                            <ShieldCheck
                              className={`w-3.5 h-3.5 shrink-0 ${
                                isSelected ? 'text-blue-300' : 'text-uecg-blue dark:text-blue-400'
                              }`}
                            />
                          )}
                        </div>
                        <div
                          className={`text-[9px] uppercase tracking-widest font-bold mt-0.5 ${
                            isSelected ? 'text-gray-300' : 'text-uecg-gray dark:text-zinc-400'
                          }`}
                        >
                          {permCount} permisos activos
                        </div>
                      </div>
                    </div>
                  </button>
                </li>
              )
            })}
          </ul>
        </nav>
      </aside>

      {/* 2. SECCIÓN DERECHA: MATRIZ DE PERMISOS (Detail) */}
      <section className="flex-1 flex flex-col min-w-0" aria-labelledby="matrix-detail-title">
        {!selectedRole ? (
          <div className="h-64 flex flex-col items-center justify-center text-uecg-gray border border-dashed border-uecg-line dark:border-zinc-800 p-8 bg-white dark:bg-zinc-900">
            <ShieldAlert className="h-12 w-12 mb-3 text-uecg-gray opacity-50" aria-hidden="true" />
            <h3 id="matrix-detail-title" className="text-xs font-black uppercase tracking-widest text-center text-uecg-dark dark:text-zinc-100">
              Seleccione un Perfil
            </h3>
            <p className="text-[10px] text-uecg-gray dark:text-zinc-400 mt-1 text-center uppercase tracking-wide">
              Elija un rol del panel izquierdo para auditar o configurar sus permisos.
            </p>
          </div>
        ) : (
          <div className="flex flex-col w-full">
            {/* Header del Rol Seleccionado */}
            <header className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-4 pb-4 border-b border-uecg-line dark:border-zinc-800">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-[9px] font-black uppercase tracking-widest px-2 py-0.5 bg-uecg-dark text-white border border-uecg-dark">
                    ROL: {selectedRole.name}
                  </span>
                  {isProtectedRole && (
                    <span className="text-[9px] font-black uppercase tracking-widest px-2 py-0.5 bg-blue-50 text-uecg-blue border border-blue-200 dark:bg-blue-950/40 dark:text-blue-400 dark:border-blue-800">
                      ROL PROTEGIDO
                    </span>
                  )}
                  <span className="text-[9px] font-mono font-bold text-uecg-gray dark:text-zinc-400">
                    ID: {selectedRole.id.substring(0, 8)}...
                  </span>
                </div>
                <h2 id="matrix-detail-title" className="text-2xl font-black uppercase tracking-tight text-uecg-dark dark:text-zinc-100">
                  {selectedRole.name.replace(/_/g, ' ')}
                </h2>
                <p className="text-[10px] font-bold text-uecg-gray dark:text-zinc-400 uppercase tracking-wide mt-0.5">
                  {selectedRole.description || 'Configuración de matriz y alcance de operaciones del sistema.'}
                </p>
              </div>

              {/* Botón Grabar Matriz */}
              <div>
                {isSuperAdminRole ? (
                  <div className="flex items-center gap-2 px-4 py-2.5 bg-gray-100 dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 text-uecg-gray dark:text-zinc-400 text-[10px] font-black uppercase tracking-widest">
                    <Lock className="w-3.5 h-3.5 text-uecg-dark dark:text-zinc-300" />
                    Política Inmutable
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => saveMatrix()}
                    disabled={isSaving}
                    className="flex items-center gap-2 bg-uecg-dark text-white px-6 py-2.5 font-black text-[10px] uppercase tracking-widest hover:bg-uecg-blue dark:hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors border border-uecg-dark shadow-sm cursor-pointer outline-none"
                    aria-label={`Grabar cambios de matriz para ${selectedRole.name}`}
                  >
                    {isSaving ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                    ) : (
                      <Save className="h-3.5 w-3.5 shrink-0" />
                    )}
                    Grabar Matriz
                  </button>
                )}
              </div>
            </header>

            {/* Banner Informativo si es SuperAdmin */}
            {isSuperAdminRole && (
              <div className="mb-4 p-3.5 bg-blue-50/60 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-900 flex items-center gap-3">
                <ShieldCheck className="w-5 h-5 text-uecg-blue dark:text-blue-400 shrink-0" />
                <p className="text-[10px] font-bold text-uecg-dark dark:text-zinc-200 uppercase tracking-wide leading-relaxed">
                  El Superadministrador posee acceso supremo absoluto (<span className="font-mono text-uecg-blue dark:text-blue-400">manage:all</span>) a todos los módulos. Esta política es inmutable para asegurar la integridad del núcleo operativo.
                </p>
              </div>
            )}

            {/* Grid de Módulos de Permisos */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full">
              {Object.entries(groupedPermissions).map(([moduleName, perms]) => {
                const activeInModule = perms.filter((p) => localPermissions.has(p.id)).length

                return (
                  <div
                    key={moduleName}
                    className="border border-uecg-line dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-sm flex flex-col overflow-hidden"
                  >
                    {/* Cabecera del Módulo */}
                    <div className="bg-gray-50 dark:bg-zinc-800/70 px-4 py-2.5 border-b border-uecg-line dark:border-zinc-800 flex justify-between items-center">
                      <h3 className="text-[10px] font-black uppercase tracking-widest text-uecg-dark dark:text-zinc-100">
                        {moduleName}
                      </h3>
                      <span className="text-[9px] font-black tracking-wider px-2 py-0.5 border border-uecg-line dark:border-zinc-700 bg-white dark:bg-zinc-800 text-uecg-blue dark:text-blue-400">
                        {activeInModule} / {perms.length} ACTIVOS
                      </span>
                    </div>

                    {/* Lista de Permisos */}
                    <div className="flex flex-col divide-y divide-uecg-line/40 dark:divide-zinc-800/40">
                      {perms.map((p) => {
                        const isChecked = localPermissions.has(p.id)

                        return (
                          <label
                            key={p.id}
                            className={`flex items-start gap-3 p-3 transition-colors cursor-pointer text-left ${
                              isChecked
                                ? 'bg-blue-50/15 dark:bg-blue-950/10'
                                : 'hover:bg-gray-50 dark:hover:bg-zinc-800/30'
                            } ${isSuperAdminRole ? 'pointer-events-none' : ''}`}
                          >
                            <div className="pt-0.5 shrink-0">
                              {/* Checkbox Suizo Brutalista */}
                              <div
                                className={`w-4 h-4 border-2 flex items-center justify-center transition-all ${
                                  isChecked
                                    ? 'bg-uecg-dark border-uecg-dark dark:bg-blue-600 dark:border-blue-600'
                                    : 'bg-white dark:bg-zinc-800 border-uecg-line dark:border-zinc-600'
                                }`}
                              >
                                {isChecked && (
                                  <Check className="w-3 h-3 text-white stroke-[3px]" />
                                )}
                              </div>
                              <input
                                type="checkbox"
                                className="sr-only"
                                checked={isChecked}
                                disabled={isSuperAdminRole}
                                onChange={() => togglePermission(p.id)}
                                aria-label={`Conceder permiso de ${p.name}`}
                              />
                            </div>

                            <div className="flex flex-col select-none">
                              <span className="text-[11px] font-black uppercase tracking-tight text-uecg-dark dark:text-zinc-100 leading-snug">
                                {p.name}
                              </span>
                              <span className="text-[9px] text-uecg-gray dark:text-zinc-400 uppercase font-bold leading-normal mt-0.5">
                                {p.desc}
                              </span>
                            </div>
                          </label>
                        )
                      })}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </section>
    </div>
  )
}

export default RbacMatrix
