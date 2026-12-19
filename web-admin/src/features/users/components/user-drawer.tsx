import { useState, useEffect } from 'react'
import { FileText, Key, PowerOff, UserCheck } from 'lucide-react'
import { toast } from 'sonner'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { DrawerShell } from '@/shared/ui/drawer-shell'
import { userSchema } from '../schemas/user.schema'
import type { UserFormValues } from '../schemas/user.schema'

import type { DrawerMode } from '../hooks/use-users-data'
import type { User } from '../types/users.types'

import UserActionConfirm from './user-action-confirm'
import StaffHandover from './staff-handover'
import { useStaffHandover } from '../hooks/use-staff-handover'
import { UsersService } from '../api/users.service'
import { apiErrorMessage } from '@/shared/api/api-error'
import UserForm from './user-form'
import { logger } from '@/shared/utils/logger'
import type { useUsersData } from '../hooks/use-users-data'
import type { CredentialTemplateProps } from './credential-template'
import { useResetOnChange } from '@/shared/hooks/use-reset-on-change'
import { previewPdf } from '@/shared/lib/pdf-preview'
import { useSaveAndClose } from '@/shared/hooks/use-save-feedback'
import { useLiveCheck } from '@/shared/hooks/use-live-check'
import { useUnsavedChanges } from '@/shared/hooks/use-unsaved-changes'
import { formSaver } from '@/shared/lib/unsaved-changes'

type UsersData = ReturnType<typeof useUsersData>

interface UserDrawerProps {
  isOpen: boolean
  onClose: () => void
  onSuccess?: () => void
  mode: DrawerMode
  userData?: User | null
  currentUserRole?: string
  // Mutaciones inyectadas desde useUsersData (mismo tipo que devuelve el hook)
  createMutation: UsersData['createMutation']
  updateMutation: UsersData['updateMutation']
  deleteMutation: UsersData['deleteMutation']
  reactivateMutation: UsersData['reactivateMutation']
  /** Desactivar / reactivar con «Deshacer» en el aviso. */
  onDeactivate: (id: string, opts?: { onSuccess?: () => void }) => void
  onReactivate: (id: string, opts?: { onSuccess?: () => void }) => void
  resetPasswordMutation: UsersData['resetPasswordMutation']
}

export default function UserDrawer({
  isOpen,
  onClose,
  onSuccess,
  mode,
  userData,
  currentUserRole,
  createMutation,
  updateMutation,
  deleteMutation,
  reactivateMutation,
  onDeactivate,
  onReactivate,
  resetPasswordMutation,
}: UserDrawerProps) {
  const [generatedEmail, setGeneratedEmail] = useState('')
  const [generatedPassword, setGeneratedPassword] = useState('')
  const [isGeneratingPDF, setIsGeneratingPDF] = useState(false)
  // Inactivar: lo que tiene a cargo y a quién se traspasa antes de la baja.
  const [handoverTo, setHandoverTo] = useState('')
  const [isHandingOver, setIsHandingOver] = useState(false)
  const handover = useStaffHandover(userData?.id, isOpen && mode === 'delete')
  // Editar: «✓ Guardado» en el botón y el drawer se cierra solo.
  const { saved, done: savedAndClose } = useSaveAndClose(isOpen, onClose)
  useResetOnChange([userData?.id, mode, isOpen], () => setHandoverTo(''))

  // 1. Formulario Reactivo con RHF + Zod
  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { errors, isDirty },
  } = useForm<UserFormValues>({
    mode: 'onTouched',
    resolver: zodResolver(userSchema),
    defaultValues: {
      fullName: '',
      role: 'DOCENTE',
    },
  })
  const watchedFullName = useWatch({ control, name: 'fullName' })
  const watchedRole = useWatch({ control, name: 'role' })

  // 2. Sincronización de Campos al Abrir
  useEffect(() => {
    if (isOpen) {
      if (userData && mode !== 'create') {
        const validRoles: Array<'SUPER_ADMIN' | 'DIRECTOR' | 'DOCENTE' | 'PADRE'> = [
          'SUPER_ADMIN',
          'DIRECTOR',
          'DOCENTE',
          'PADRE',
        ]
        const matchedRole =
          validRoles.find(
            (r) => r === userData.role || (r === 'SUPER_ADMIN' && userData.role === 'ADMIN'),
          ) || 'DOCENTE'

        reset({
          fullName: userData.fullName,
          role: matchedRole,
        })
      } else if (mode === 'create') {
        reset({
          fullName: '',
          role: 'DOCENTE',
        })
      }
    }
  }, [isOpen, userData, mode, reset])

  // Correo y clave mostrados: los del usuario al editar, vacíos al crear.
  useResetOnChange([isOpen, mode, userData?.id], () => {
    if (!isOpen) return
    setGeneratedEmail(userData && mode !== 'create' ? userData.email : '')
    setGeneratedPassword('')
  }, { immediate: true })

  const fullNameValue = watchedFullName || ''

  // Dos personas pueden generar el mismo correo: se usa el siguiente libre.
  const emailCheck = useLiveCheck(
    'user-email',
    isOpen && mode === 'create' && generatedEmail ? generatedEmail : null,
    UsersService.checkEmail,
  )
  const finalEmail = emailCheck.result?.suggestion ?? generatedEmail

  // 3. Autogenerar Correo y Clave Temporal
  useResetOnChange([mode, fullNameValue], () => {
    if (mode === 'create' && fullNameValue.length > 2) {
      // Sin tildes ni ñ: «Peña» → «pena» (antes se perdía la letra: «pea»).
      const parts = fullNameValue.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().split(/\s+/)
      const emailBase =
        parts.length > 1 ? `${parts[0].charAt(0)}.${parts[parts.length - 1]}` : parts[0]
      setGeneratedEmail(`${emailBase}@uecg.edu.bo`.replace(/[^a-z0-9.@]/g, ''))
      if (!generatedPassword) {
        setGeneratedPassword(Math.random().toString(36).slice(-8) + Math.floor(Math.random() * 100))
      }
    } else if (mode === 'create') {
      setGeneratedEmail('')
      setGeneratedPassword('')
    }
  })

  // Escape lo maneja DrawerShell (respeta isSubmitting): un segundo listener cerraba dos veces y saltaba esa protección.

  // Compilar Credencial PDF
  const generatePDF = async (filename: string, pdfData: CredentialTemplateProps) => {
    setIsGeneratingPDF(true)
    toast('Generando la credencial...', { icon: <FileText className="w-4 h-4" /> })

    try {
      const { pdf } = await import('@react-pdf/renderer')
      const { CredentialTemplate } = await import('./credential-template')
      const blob = await pdf(<CredentialTemplate {...pdfData} />).toBlob()
      previewPdf(blob, filename, `Credencial · ${pdfData.fullName ?? filename}`)
    } catch (error) {
      logger.error(error)
      toast.error('Error al compilar el PDF')
    } finally {
      setIsGeneratingPDF(false)
    }
  }

  // 4. Submit Handlers
  const handleFormSubmit = (values: UserFormValues) => {
    if (mode === 'create') {
      createMutation.mutate(
        {
          fullName: values.fullName,
          email: finalEmail,
          passwordRaw: generatedPassword,
          role: values.role,
        },
        {
          onSuccess: async () => {
            toast.success('USUARIO CREADO EXITOSAMENTE')
            const requirePDF = `Credencial_${values.fullName.replace(/ /g, '_')}.pdf`
            await generatePDF(requirePDF, {
              mode,
              fullName: values.fullName,
              role: values.role,
              generatedEmail: finalEmail,
              generatedPassword,
            })
            if (onSuccess) onSuccess()
            onClose()
          },
        }
      )
    } else if (mode === 'edit' && userData?.id) {
      updateMutation.mutate(
        {
          id: userData.id,
          data: { fullName: values.fullName, role: values.role },
        },
        {
          onSuccess: () => {
            if (onSuccess) onSuccess()
            savedAndClose()
          },
        }
      )
    }
  }

  // Aviso al cerrar o salir con cambios sin guardar (DECISIONES_UX §12).
  useUnsavedChanges(isDirty, { label: 'la cuenta', save: formSaver(handleSubmit, handleFormSubmit) })

  const handleConfirmAction = () => {
    if (!userData?.id) return

    if (mode === 'delete') {
      const userId = userData.id
      const deactivate = () =>
        onDeactivate(userId, {
          onSuccess: () => {
            if (onSuccess) onSuccess()
            onClose()
          },
        })
      if (!handoverTo) return deactivate()
      // Primero el traspaso: si falla, la cuenta sigue activa y no queda nada huérfano.
      setIsHandingOver(true)
      UsersService.handover(userId, handoverTo)
        .then((r) => {
          toast.success(`Traspaso hecho: ${r.assignments} materia(s), ${r.advisorOf} asesoría(s)`)
          deactivate()
        })
        .catch((e) => toast.error(apiErrorMessage(e, 'No se pudo hacer el traspaso')))
        .finally(() => setIsHandingOver(false))
    } else if (mode === 'reactivate') {
      onReactivate(userData.id, {
        onSuccess: () => {
          if (onSuccess) onSuccess()
          onClose()
        },
      })
    } else if (mode === 'reset') {
      resetPasswordMutation.mutate(userData.id, {
        onSuccess: async (result) => {
          let copied = false
          try {
            await navigator.clipboard.writeText(result.newPassword)
            copied = true
          } catch {
            /* sin permiso de portapapeles: queda el PDF */
          }
          toast.success(
            copied
              ? 'CREDENCIALES RESTAURADAS · contraseña temporal copiada al portapapeles'
              : 'CREDENCIALES RESTAURADAS',
          )
          const requirePDF = `Recuperacion_${result.fullName.replace(/ /g, '_')}.pdf`
          await generatePDF(requirePDF, {
            mode,
            fullName: result.fullName,
            role: userData.role,
            generatedEmail: userData.email,
            generatedPassword: result.newPassword,
          })
          if (onSuccess) onSuccess()
          onClose()
        },
      })
    }
  }

  const isSubmitting =
    createMutation.isPending ||
    updateMutation.isPending ||
    deleteMutation.isPending ||
    reactivateMutation.isPending ||
    resetPasswordMutation.isPending ||
    isHandingOver

  const titles = {
    create: 'Nuevo Usuario',
    edit: 'Editar Perfil',
    delete: 'Inactivar Cuenta',
    reset: 'Restaurar Clave',
    reactivate: 'Reactivar Cuenta',
  }

  const kickers = {
    create: 'Gestión de Personal',
    edit: 'Gestión de Personal',
    delete: 'Control de Accesos',
    reset: 'Seguridad & Credenciales',
    reactivate: 'Control de Accesos',
  }

  const iconDisplay =
    mode === 'delete' ? (
      <PowerOff className="w-5 h-5 text-white" />
    ) : mode === 'reactivate' ? (
      <UserCheck className="w-5 h-5 text-white" />
    ) : mode === 'reset' ? (
      <Key className="w-5 h-5 text-white" />
    ) : mode === 'create' ? (
      '+'
    ) : (
      userData?.fullName?.charAt(0).toUpperCase() || 'U'
    )

  return (
    <DrawerShell
      isOpen={isOpen}
      onClose={onClose}
      title={titles[mode]}
      kicker={kickers[mode]}
      icon={iconDisplay}
      headerVariant="default"
      isSubmitting={isSubmitting}
      maxWidth="max-w-[420px]"
    >
      {/* Contenedor scrollable */}
      <div className="p-4 sm:p-6 overflow-y-auto flex-1 custom-scrollbar" tabIndex={0}>
        {mode === 'delete' || mode === 'reactivate' || mode === 'reset' ? (
          <UserActionConfirm
            mode={mode}
            fullName={userData?.fullName || ''}
            onCancel={onClose}
            onConfirm={handleConfirmAction}
            isSubmitting={isSubmitting}
            isGeneratingPDF={isGeneratingPDF}
            confirmText={
              mode === 'delete' && handover.hasTeaching
                ? handoverTo
                  ? 'Traspasar e inactivar'
                  : 'Inactivar sin traspaso'
                : undefined
            }
          >
            {mode === 'delete' && (
              <StaffHandover
                duties={handover.duties}
                isLoading={handover.isLoading}
                hasTeaching={handover.hasTeaching}
                teachers={handover.teachers}
                toUserId={handoverTo}
                onChange={setHandoverTo}
              />
            )}
          </UserActionConfirm>
        ) : (
          <UserForm
            mode={mode}
            currentUserRole={currentUserRole}
            selectedRole={watchedRole}
            register={register}
            errors={errors}
            fullNameValue={fullNameValue}
            generatedEmail={finalEmail}
            emailStatus={
              emailCheck.checking
                ? { tone: 'checking', message: 'Comprobando si el correo está libre…' }
                : emailCheck.result?.available
                  ? { tone: 'ok', message: 'Correo disponible' }
                  : emailCheck.result?.suggestion
                    ? { tone: 'warning', message: `${generatedEmail} ya existe: se usará este` }
                    : null
            }
            generatedPassword={generatedPassword}
            onSubmit={handleSubmit(handleFormSubmit)}
            isSubmitting={isSubmitting}
            isGeneratingPDF={isGeneratingPDF}
            saved={saved}
          />
        )}
      </div>
    </DrawerShell>
  )
}

