import { useMemo } from 'react'
import { DrawerActions } from '@/shared/ui/drawer-shell'
import { useQuery } from '@tanstack/react-query'
import { UsersService } from '../api/users.service'
import { CheckCircle2, FileText, Edit } from 'lucide-react'
import type { UseFormRegister, FieldErrors } from 'react-hook-form'
import type { UserFormValues } from '../schemas/user.schema'

import { Button, FieldStatus, SwissFormSelect, type FieldStatusValue } from '@/shared/ui'
import { roleLabel } from '@/shared/constants/role-labels'

interface UserFormProps {
  mode: 'create' | 'edit'
  currentUserRole?: string
  /** Rol elegido en el desplegable: su descripción se muestra debajo. */
  selectedRole?: string
  register: UseFormRegister<UserFormValues>
  errors: FieldErrors<UserFormValues>
  fullNameValue: string
  generatedEmail: string
  /** Verificación en vivo del correo generado. */
  emailStatus?: FieldStatusValue | null
  generatedPassword?: string
  onSubmit: (e: React.FormEvent) => void
  isSubmitting: boolean
  /** Recién guardado (editar): el botón muestra «✓ Guardado» antes de cerrar. */
  saved?: boolean
  isGeneratingPDF: boolean
}

export default function UserForm({
  mode,
  currentUserRole,
  selectedRole,
  register,
  errors,
  fullNameValue,
  generatedEmail,
  emailStatus,
  generatedPassword,
  onSubmit,
  isSubmitting,
  saved = false,
  isGeneratingPDF,
}: UserFormProps) {
  const isProcessing = isSubmitting || isGeneratingPDF

  // Roles asignables según la jerarquía: los entrega la API (excluye plantillas sin activar).
  // Mientras carga, o si falla, se usa un listado base.
  const { data: apiRoles } = useQuery({
    queryKey: ['assignable-roles'],
    queryFn: UsersService.getAssignableRoles,
    staleTime: 5 * 60_000,
  })

  const availableRoles = useMemo(() => {
    if (apiRoles && apiRoles.length > 0) return apiRoles
    const base = [
      { value: 'DOCENTE', label: 'Plantel Docente (Web & App)' },
      { value: 'PORTERO', label: 'Portería (App móvil)' },
      { value: 'PADRE', label: 'Padre de Familia / Tutor' },
    ]
    return currentUserRole === 'SUPER_ADMIN'
      ? [{ value: 'DIRECTOR', label: 'Director(a) General Titular' }, ...base]
      : base
  }, [apiRoles, currentUserRole])

  // La opción dice solo el rol («Secretaría»); qué hace va debajo, sin el prefijo «Plantilla:».
  const selectedDescription = useMemo(() => {
    const desc = availableRoles.find((r) => r.value === selectedRole)?.label ?? ''
    const clean = desc.replace(/^plantilla:\s*/i, '').trim()
    return clean && clean.toLowerCase() !== roleLabel(selectedRole).toLowerCase() && clean !== selectedRole ? clean : ''
  }, [availableRoles, selectedRole])

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5">
      <div>
        <label htmlFor="user-fullname-input" className="label-swiss !text-micro !mb-1.5 block">
          Nombre Completo
        </label>
        <input
          id="user-fullname-input"
          type="text"
          placeholder="Ej. Carlos Mendoza"
          {...register('fullName')}
          className="uecg-field w-full uppercase font-bold"
          required
          disabled={isProcessing}
          aria-invalid={!!errors.fullName}
          aria-describedby={errors.fullName ? 'fullname-error' : undefined}
        />
        <FieldStatus id="fullname-error" error={errors.fullName?.message} />
      </div>

      <div>
        <label htmlFor="user-role-select" className="label-swiss !text-micro !mb-1.5 block">
          Rol
        </label>
        <SwissFormSelect
          id="user-role-select"
          {...register('role')}
          className="uecg-field w-full uppercase font-bold cursor-pointer"
          disabled={isProcessing}
          aria-invalid={!!errors.role}
          aria-describedby={errors.role ? 'role-error' : selectedDescription ? 'role-description' : undefined}
        >
          {availableRoles.map((r) => (
            <option key={r.value} value={r.value}>
              {roleLabel(r.value)}
            </option>
          ))}
        </SwissFormSelect>
        {selectedDescription && !errors.role && (
          <p id="role-description" className="text-micro text-uecg-gray mt-1.5 leading-relaxed">
            {selectedDescription}
          </p>
        )}
        {errors.role && (
          <span
            id="role-error"
            className="text-micro text-red-600 font-bold uppercase tracking-wider mt-1.5 block"
          >
            {errors.role.message}
          </span>
        )}
      </div>

      {mode === 'edit' && (
        <div>
          <label htmlFor="user-email-disabled" className="label-swiss !text-micro !mb-1.5 block">
            Correo Institucional (No editable)
          </label>
          <input
            id="user-email-disabled"
            type="text"
            value={generatedEmail}
            disabled
            className="uecg-field w-full font-bold cursor-not-allowed"
          />
        </div>
      )}

      {mode === 'create' && fullNameValue.length > 2 && (
        <div className="mt-2 bg-blue-50/50 border border-blue-100 p-4 animate-in fade-in slide-in-from-top-1 duration-200">
          <h3 className="text-micro uppercase tracking-widest font-black text-uecg-blue mb-3 flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5" /> Autogenerado
          </h3>
          <div className="space-y-3">
            <div>
              <p className="font-bold text-uecg-text text-sm truncate">{generatedEmail}</p>
              <FieldStatus status={emailStatus} />
            </div>
            {generatedPassword && (
              <div>
                <p className="tabular-nums bg-white border border-uecg-line px-2 py-1 inline-block font-bold tracking-widest text-xs">
                  {generatedPassword}
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      <DrawerActions>
        <Button variant="primary" size="lg"
          type="submit"
          loading={isProcessing}
          loadingText={mode === 'create' ? (isGeneratingPDF ? 'Generando credencial…' : 'Creando cuenta…') : 'Guardando…'}
          saved={saved}
          leftIcon={mode === 'create' ? <FileText className="w-3.5 h-3.5" /> : <Edit className="w-3.5 h-3.5" />}
          disabled={fullNameValue.length < 3 || emailStatus?.tone === 'checking'}
          disabledReason={fullNameValue.length < 3 ? 'Escribe el nombre completo (al menos 3 letras)' : 'Comprobando el correo…'}
          className="w-full"
        >
          {mode === 'create' ? 'Crear y ver credencial' : 'Guardar Cambios'}
        </Button>
      </DrawerActions>
    </form>
  )
}
