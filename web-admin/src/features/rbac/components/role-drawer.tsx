import { useState, useEffect, useMemo } from 'react'
import { ShieldAlert, Save, AlertTriangle, Users, Check, ShieldCheck } from 'lucide-react'
import { toast } from 'sonner'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import * as z from 'zod'
import { DrawerShell } from '@/shared/ui/drawer-shell'


import { RbacService } from '../api/rbac.service'
import type { Role, Permission } from '../api/rbac.service'
import { PERMISSIONS_DICT } from '../utils/permissions-dictionary'
import { PROTECTED_ROLES } from '../constants/protected-roles'
import { confirm, Button, TypeToConfirmInput, matchesConfirmText, SwissFormSelect, SwissTextarea } from '@/shared/ui'
import type { ApiError } from '@/shared/api/api-error'
import { useResetOnChange } from '@/shared/hooks/use-reset-on-change'
import { apiErrorMessage } from '@/shared/api/api-error'
import { useUnsavedChanges } from '@/shared/hooks/use-unsaved-changes'
import { formSaver } from '@/shared/lib/unsaved-changes'

/** `duplicate`: rol nuevo con los mismos permisos que `roleData`. */
export type RoleDrawerMode = 'create' | 'duplicate' | 'edit_permissions' | 'delete'

interface RoleDrawerProps {
  isOpen: boolean
  onClose: () => void
  onSuccess: () => void
  mode: RoleDrawerMode
  roleData: Role | null
}

interface UIPermission {
  id: string
  rawKey: string
  name: string
  desc: string
}

// 1. Esquema estricto de validación Zod para la creación de Roles
const roleSchema = z.object({
  name: z
    .string()
    .min(3, 'El nombre debe tener al menos 3 caracteres.')
    .max(25, 'El nombre no puede exceder 25 caracteres.')
    .regex(/^[A-Za-zñÑáéíóúÁÉÍÓÚ_ ]+$/, 'Solo se permiten letras, espacios y guiones bajos.'),
  description: z
    .string()
    .min(5, 'La descripción debe detallar el alcance (mínimo 5 caracteres).')
    .max(150, 'La descripción no puede exceder 150 caracteres.'),
  templateName: z.string().optional(),
})

type RoleFormValues = z.infer<typeof roleSchema>

export default function RoleDrawer({
  isOpen,
  onClose,
  onSuccess,
  mode,
  roleData,
}: RoleDrawerProps) {
  const queryClient = useQueryClient()
  const [localPermissions, setLocalPermissions] = useState<Set<string>>(new Set())

  // 2. Formulario reactivo con React Hook Form + Resolver Zod
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<RoleFormValues>({
    mode: 'onTouched',
    resolver: zodResolver(roleSchema),
    defaultValues: {
      name: '',
      description: '',
      templateName: '',
    },
  })

  // 3. Obtener catálogo total de permisos si estamos en edición
  const { data: catalog } = useQuery<Permission[]>({
    queryKey: ['permissions-catalog'],
    queryFn: RbacService.getPermissionsCatalog,
    enabled: isOpen && mode === 'edit_permissions',
  })

  // 4. Resetear estados al abrir/cerrar o cambiar de rol
  const activePermIds = roleData?.permissions?.map((p) => p.permission.id) ?? []
  useResetOnChange([isOpen, mode, roleData?.id, activePermIds], () => {
    if (isOpen && mode === 'edit_permissions' && roleData) setLocalPermissions(new Set(activePermIds))
  }, { immediate: true })
  // Eliminar un rol es crítico: hay que escribir su nombre para habilitar el botón.
  const [typedRoleName, setTypedRoleName] = useState('')
  const roleDisplayName = roleData?.name.replace(/_/g, ' ') ?? ''
  useResetOnChange([isOpen, mode, roleData?.id], () => setTypedRoleName(''))
  const deleteNameOk = mode !== 'delete' || matchesConfirmText(typedRoleName, roleDisplayName)
  // reset() es de react-hook-form (estado externo): se queda en un efecto.
  useEffect(() => {
    if (isOpen && mode === 'create') reset({ name: '', description: '', templateName: '' })
    if (isOpen && mode === 'duplicate' && roleData) {
      // El nombre admite 25 caracteres: se recorta el original para que quepa «_COPIA».
      reset({
        name: `${roleData.name.slice(0, 19)}_COPIA`,
        description: roleData.description?.trim() || `Copia de ${roleData.name}`,
        templateName: '',
      })
    }
  }, [isOpen, mode, roleData, reset])

  // Escape lo maneja DrawerShell (respeta isSubmitting): un segundo listener cerraba dos veces y saltaba esa protección.

  // 5. Agrupación y traducción visual coherente de los permisos del catálogo
  const groupedPermissions = useMemo(() => {
    if (!catalog || !Array.isArray(catalog)) return {}

    const groups: Record<string, UIPermission[]> = {}

    catalog.forEach((p) => {
      const rawKey = `${p.action}:${p.subject}`

      // Excluimos 'manage:all:all' por ser el comodín exclusivo del root
      if (rawKey === 'manage:all:all') return

      const uiData = PERMISSIONS_DICT[rawKey] || {
        module: `⚙️ MÓDULO TÉCNICO: ${p.subject.toUpperCase()}`,
        name: `Acción: ${p.action.toUpperCase()}`,
        desc: p.description || 'Habilidad del sistema sin traducción visual.',
      }

      if (!groups[uiData.module]) {
        groups[uiData.module] = []
      }

      groups[uiData.module].push({
        id: p.id,
        rawKey,
        name: uiData.name,
        desc: uiData.desc,
      })
    })

    return Object.keys(groups)
      .sort()
      .reduce(
        (acc, key) => {
          acc[key] = groups[key]
          return acc
        },
        {} as Record<string, UIPermission[]>
      )
  }, [catalog])

  const togglePermission = (permissionId: string) => {
    setLocalPermissions((prev) => {
      const next = new Set(prev)
      if (next.has(permissionId)) {
        next.delete(permissionId)
      } else {
        next.add(permissionId)
      }
      return next
    })
  }

  // 6. Mutación del Drawer
  const actionMutation = useMutation({
    mutationFn: async (formData?: RoleFormValues) => {
      if ((mode === 'create' || mode === 'duplicate') && formData) {
        // Normalizamos el código del rol: Mayúsculas y con guiones bajos en vez de espacios
        const normalizedName = formData.name.trim().toUpperCase().replace(/ /g, '_')
        await RbacService.createRole({
          name: normalizedName,
          description: formData.description.trim(),
          ...(mode === 'duplicate' && roleData
            ? { permissionIds: roleData.permissions.map((p) => p.permission.id) }
            : { templateName: formData.templateName || undefined }),
        })
        return mode === 'duplicate'
          ? `Rol duplicado con ${roleData?.permissions.length ?? 0} permisos.`
          : 'Política de acceso creada de forma exitosa.'
      } else if (mode === 'edit_permissions' && roleData) {
        await RbacService.updateRolePermissions(roleData.id, Array.from(localPermissions))
        return 'Permisos guardados.'
      } else if (mode === 'delete' && roleData) {
        await RbacService.deleteRole(roleData.id)
        return 'Política de acceso y perfil eliminados.'
      }
      throw new Error('Operación no permitida o datos incompletos.')
    },
    onSuccess: (message) => {
      toast.success(message)
      queryClient.invalidateQueries({ queryKey: ['roles'] })
      
      // Detonamos refresco para re-renders de enrutador en vivo si alteramos permisos
      if (mode === 'edit_permissions') {
        window.dispatchEvent(new Event('storage-update'))
      }
      
      onSuccess()
      onClose()
    },
    onError: (error: ApiError) => {
      const msg = apiErrorMessage(error, 'Error al procesar la operación')
      toast.error(typeof msg === 'string' ? msg : msg[0])
    },
  })

  const isSubmitting = actionMutation.isPending
  const userCount = roleData?._count?.users || 0

  const canReset =
    mode === 'edit_permissions' &&
    !!roleData &&
    roleData.name !== 'SUPER_ADMIN' &&
    PROTECTED_ROLES.includes(roleData.name)

  const resetMutation = useMutation({
    mutationFn: async () => {
      if (!roleData) throw new Error('Sin rol seleccionado')
      return RbacService.resetRoleToDefaults(roleData.id)
    },
    onSuccess: () => {
      toast.success('Permisos restablecidos a los valores de fábrica.')
      queryClient.invalidateQueries({ queryKey: ['roles'] })
      window.dispatchEvent(new Event('storage-update'))
      onSuccess()
      onClose()
    },
    onError: (error: ApiError) => {
      const msg = apiErrorMessage(error, 'No se pudo restablecer el rol')
      toast.error(typeof msg === 'string' ? msg : msg[0])
    },
  })

  const handleReset = async () => {
    const ok = await confirm({
      title: `¿Restablecer los permisos de ${roleData?.name.replace(/_/g, ' ') ?? 'este rol'}?`,
      consequences: ['El rol vuelve a sus permisos de fábrica.', 'Se pierden los cambios hechos a mano en sus permisos.'],
      tone: 'danger',
      confirmLabel: 'Restablecer permisos',
    })
    if (ok) resetMutation.mutate()
  }

  const handleFormSubmit = (data: RoleFormValues) => {
    actionMutation.mutate(data)
  }

  // Aviso al cerrar o salir con cambios sin guardar (DECISIONES_UX §12).
  useUnsavedChanges(isDirty, { label: 'el rol', save: formSaver(handleSubmit, handleFormSubmit) })

  const renderContent = () => {
    if (mode === 'create' || mode === 'duplicate') {
      return (
        <form
          id="create-role-form"
          onSubmit={handleSubmit(handleFormSubmit)}
          className="flex flex-col gap-6 p-6"
        >
          <div>
            <label
              htmlFor="role-name-input"
              className="text-micro font-black uppercase tracking-widest text-uecg-dark mb-1.5 block"
            >
              Nombre del Perfil
            </label>
            <input
              id="role-name-input"
              type="text"
              placeholder="EJ. PSICOLOGO"
              {...register('name')}
              className="uecg-field w-full font-bold uppercase"
              disabled={isSubmitting}
              aria-invalid={!!errors.name}
              aria-describedby={errors.name ? 'role-name-error' : undefined}
            />
            {errors.name && (
              <span
                id="role-name-error"
                className="text-micro text-red-600 font-bold uppercase tracking-wider mt-1.5 block"
              >
                {errors.name.message}
              </span>
            )}
          </div>

          {mode === 'duplicate' && roleData ? (
            <p className="border border-uecg-line bg-uecg-surface p-3 text-caption text-uecg-text">
              Se copiarán los <strong>{roleData.permissions.length} permisos</strong> de {roleData.name}. Podrás ajustarlos
              después en su matriz de permisos.
            </p>
          ) : (
          <div>
            <label
              htmlFor="role-template-select"
              className="text-micro font-black uppercase tracking-widest text-uecg-dark mb-1.5 block"
            >
              Copiar permisos de una plantilla (opcional)
            </label>
            <SwissFormSelect
              id="role-template-select"
              {...register('templateName')}
              disabled={isSubmitting}
              className="uecg-field w-full font-bold"
            >
              <option value="">Sin plantilla (rol vacío)</option>
              <option value="SECRETARIA">Secretaría</option>
              <option value="REGENTE">Regencia</option>
            </SwissFormSelect>
          </div>
          )}

          <div>
            <label
              htmlFor="role-desc-input"
              className="text-micro font-black uppercase tracking-widest text-uecg-dark mb-1.5 block"
            >
              Descripción Alcance
            </label>
            <SwissTextarea
              id="role-desc-input"
              rows={4}
              placeholder="Describe el alcance de las responsabilidades de este rol..."
              {...register('description')}
              className="uecg-field w-full resize-none"
              disabled={isSubmitting}
              aria-invalid={!!errors.description}
              aria-describedby={errors.description ? 'role-desc-error' : undefined}
            />
            {errors.description && (
              <span
                id="role-desc-error"
                className="text-micro text-red-600 font-bold uppercase tracking-wider mt-1.5 block"
              >
                {errors.description.message}
              </span>
            )}
          </div>
        </form>
      )
    }

    if (mode === 'delete') {
      return (
        <div className="p-8 flex flex-col items-center text-center">
          <div className="w-16 h-16 bg-red-50 border border-red-200 rounded-full flex items-center justify-center mb-5 animate-bounce">
            <AlertTriangle className="w-8 h-8 text-red-600" />
          </div>
          <h3 className="text-xl font-black uppercase tracking-tighter text-uecg-dark mb-3">
            ¿Eliminar el Rol {roleData?.name.replace(/_/g, ' ')}?
          </h3>

          {userCount > 0 ? (
            <div
              className="mt-4 border-2 border-yellow-300 bg-yellow-50/50 p-5 text-left w-full shadow-sm animate-in fade-in slide-in-from-bottom-2 duration-300"
              role="alert"
            >
              <h4 className="text-micro font-black uppercase tracking-widest text-yellow-800 flex items-center gap-2 mb-2.5">
                <Users className="w-4 h-4" /> Operación Bloqueada
              </h4>
              <p className="text-caption text-yellow-900 font-medium leading-relaxed uppercase tracking-wide">
                Este perfil de acceso está asignado actualmente a{' '}
                <span className="font-black bg-yellow-200 px-1.5 py-0.5 rounded-sm">
                  {userCount} usuarios
                </span>
                . Debes reasignar a estas personas a otro rol antes de poder purgar esta política de seguridad.
              </p>
            </div>
          ) : (
            <div className="w-full flex flex-col gap-4 text-left">
              <p className="text-xs text-uecg-gray font-medium uppercase tracking-wide mt-2 leading-relaxed text-center">
                Esta acción es irreversible y purgará los privilegios del rol en la base de datos. Ningún usuario
                se verá afectado debido a que el rol está vacío.
              </p>
              <TypeToConfirmInput expected={roleDisplayName} value={typedRoleName} onChange={setTypedRoleName} />
            </div>
          )}
        </div>
      )
    }

    if (mode === 'edit_permissions') {
      return (
        <div className="p-6 flex flex-col gap-6">
          <div className="bg-gray-50 border border-uecg-line p-4.5 shadow-sm flex justify-between items-center">
            <div>
              <span className="text-micro font-black uppercase tracking-widest text-uecg-gray">
                Perfil Auditado
              </span>
              <h3 className="text-lg font-black uppercase tracking-tighter text-uecg-dark mt-0.5">
                {roleData?.name.replace(/_/g, ' ')}
              </h3>
            </div>
            <ShieldAlert className="w-7 h-7 text-uecg-blue opacity-50 shrink-0" />
          </div>

          <div className="flex flex-col gap-5">
            {Object.entries(groupedPermissions).map(([moduleName, perms]) => (
              <fieldset
                key={moduleName}
                className="border border-uecg-line bg-white shadow-sm overflow-hidden"
              >
                <legend className="sr-only">{moduleName}</legend>
                <h4 className="text-micro font-black uppercase tracking-widest bg-gray-50 border-b border-uecg-line p-3.5 text-uecg-dark">
                  {moduleName}
                </h4>
                <div className="flex flex-col">
                  {perms.map((p, index) => {
                    const isChecked = localPermissions.has(p.id)
                    return (
                      <label
                        key={p.id}
                        className={`flex items-start gap-4 cursor-pointer group p-4.5 transition-colors duration-150 hover:bg-blue-50/20 focus-within:bg-blue-50/30 ${
                          index !== perms.length - 1 ? 'border-b border-uecg-line' : ''
                        }`}
                      >
                        <div className="pt-0.5">
                          {/* Checkbox Suizo Accesible por Teclado */}
                          <div
                            className={`w-4 h-4 border flex items-center justify-center transition-all duration-150 shadow-sm ${
                              isChecked
                                ? 'bg-uecg-blue border-uecg-blue text-white scale-105'
                                : 'bg-white border-gray-300 group-hover:border-uecg-blue'
                            } group-focus-within:ring-2 group-focus-within:ring-uecg-blue group-focus-within:ring-offset-1`}
                          >
                            {isChecked && (
                              <Check className="w-3 h-3 text-white" strokeWidth={3} />
                            )}
                          </div>
                          {/* Input nativo enfocado de forma oculta en el DOM */}
                          <input
                            type="checkbox"
                            className="sr-only"
                            checked={isChecked}
                            onChange={() => togglePermission(p.id)}
                            aria-label={`Conceder habilidad ${p.name}`}
                          />
                        </div>
                        <div className="flex flex-col select-none">
                          <span
                            className={`text-caption font-black uppercase tracking-tight leading-none mb-1 ${
                              isChecked ? 'text-uecg-blue' : 'text-uecg-dark'
                            }`}
                          >
                            {p.name}
                          </span>
                          <span className="text-micro font-bold text-uecg-gray uppercase tracking-wider leading-relaxed">
                            {p.desc}
                          </span>
                        </div>
                      </label>
                    )
                  })}
                </div>
              </fieldset>
            ))}
          </div>
        </div>
      )
    }
  }

  const isFormMode = mode === 'create' || mode === 'duplicate'
  const title =
    mode === 'create'
      ? 'Definir Rol'
      : mode === 'duplicate'
      ? 'Duplicar rol'
      : mode === 'delete'
      ? 'Eliminar rol'
      : 'Permisos del rol'

  return (
    <DrawerShell
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      kicker="Políticas de Acceso"
      icon={mode === 'delete' ? '!' : <ShieldCheck className="w-5 h-5 text-white" />}
      headerVariant={mode === 'delete' ? 'danger' : 'default'}
      isSubmitting={isSubmitting}
      maxWidth="max-w-[500px]"
    >
      <div className="flex flex-col h-full overflow-hidden">
        <div className="overflow-y-auto flex-1 custom-scrollbar bg-white" tabIndex={0}>
          {renderContent()}
        </div>

        {/* Pie de Página / Acciones */}
        <div className="p-4 sm:p-5 border-t border-uecg-line bg-gray-50 flex flex-wrap justify-end gap-3 shrink-0">
          {canReset && (
            <Button variant="secondary" size="lg"
              onClick={handleReset}
              disabled={isSubmitting || resetMutation.isPending} className="mr-auto"
            >
              Restablecer valores de fábrica
            </Button>
          )}
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="px-5 py-3 text-micro font-black uppercase tracking-widest text-uecg-gray hover:text-uecg-dark hover:bg-gray-200 transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer outline-none focus:ring-2 focus:ring-uecg-gray"
          >
            Cancelar
          </button>

          {mode !== 'delete' || (mode === 'delete' && userCount === 0) ? (
            <button
              type={isFormMode ? 'submit' : 'button'}
              form={isFormMode ? 'create-role-form' : undefined}
              onClick={!isFormMode ? () => actionMutation.mutate(undefined) : undefined}
              disabled={isSubmitting || !deleteNameOk}
              className={`px-5 py-3 text-micro font-black uppercase tracking-widest flex items-center gap-2 text-white transition-all shadow-[4px_4px_0px_rgba(0,0,0,0.15)] hover:shadow-[4px_4px_0px_rgba(0,0,0,0.35)] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer outline-none focus:ring-2
                ${
                  mode === 'delete'
                    ? 'bg-red-600 hover:bg-red-700 focus:ring-red-600'
                    : 'bg-uecg-blue hover:bg-uecg-dark focus:ring-uecg-blue'
                }
              `}
            >
              {isSubmitting ? (
                <span className="flex items-center gap-2">
                  <svg
                    className="animate-spin -ml-1 mr-1 h-3.5 w-3.5 text-white"
                    fill="none"
                    viewBox="0 0 24 24"
                  >
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="4"
                    />
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                    />
                  </svg>
                  Procesando...
                </span>
              ) : (
                <>
                  {mode === 'delete' ? (
                    <AlertTriangle className="w-3.5 h-3.5 stroke-[2.5px]" />
                  ) : (
                    <Save className="w-3.5 h-3.5" />
                  )}
                  {mode === 'delete' ? 'Confirmar Eliminación' : 'Guardar Cambios'}
                </>
              )}
            </button>
          ) : null}
        </div>
      </div>
    </DrawerShell>
  )
}

