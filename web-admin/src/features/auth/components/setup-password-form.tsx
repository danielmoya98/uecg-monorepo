import { useEffect, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowRight, Eye, EyeOff, ShieldCheck } from 'lucide-react'
import { toast } from 'sonner'

import { SwissInput } from '@/shared/ui/swiss-input'
import {
  setupPasswordSchema,
  type SetupPasswordValues,
} from '../schemas/auth.schema'
import { useSetupPassword } from '../hooks/use-setup-password'
import { Spinner, Button, FieldStatus, IconButton, PasswordStrengthMeter } from '@/shared/ui'
import { matchStatus } from '@/shared/lib/password-match'

export function SetupPasswordForm() {
  const navigate = useNavigate()
  const setupMutation = useSetupPassword()

  const [showTempPassword, setShowTempPassword] = useState(false)
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)

  const {
    register,
    handleSubmit,
    control,
    getValues,
    trigger,
    formState: { errors },
  } = useForm<SetupPasswordValues>({
    mode: 'onTouched',
    resolver: zodResolver(setupPasswordSchema),
    defaultValues: {
      tempPassword: '',
      newPassword: '',
      confirmPassword: '',
    },
  })
  const [watchedNewPassword, confirmValue] = useWatch({ control, name: ['newPassword', 'confirmPassword'] })

  const newPasswordValue = watchedNewPassword

  useEffect(() => {
    const token = localStorage.getItem('uecg_setup_token')
    if (!token) {
      toast.error('Sesión inválida')
      navigate({ to: '/' })
    }
  }, [navigate])

  const onSubmit = (data: SetupPasswordValues) => {
    const setupToken = localStorage.getItem('uecg_setup_token')
    if (!setupToken) return

    setupMutation.mutate({
      setupToken,
      newPassword: data.newPassword,
    })
  }

  const makePasswordToggle = (
    visible: boolean,
    setVisible: React.Dispatch<React.SetStateAction<boolean>>,
    label: string,
  ) => (
    <IconButton label={visible ? `Ocultar ${label}` : `Mostrar ${label}`} size="xs"
      onClick={() => setVisible((v) => !v)}
      disabled={setupMutation.isPending}
    >
      {visible ? (
        <EyeOff className="w-4 h-4" strokeWidth={2} />
      ) : (
        <Eye className="w-4 h-4" strokeWidth={2} />
      )}
    </IconButton>
  )

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="flex flex-col gap-6"
    >
      <header className="mb-2 border-b border-uecg-line pb-5">
        <div className="flex items-center gap-2 mb-2 text-red-600">
          <ShieldCheck className="w-4 h-4" />

          <span className="text-micro font-black uppercase tracking-widest">
            Paso Obligatorio
          </span>
        </div>

        <h2 className="text-3xl font-black tracking-tighter uppercase text-uecg-dark leading-none">
          Nueva Clave
        </h2>
      </header>

      <div className="flex flex-col gap-5">
        <SwissInput
          id="tempPassword"
          type={showTempPassword ? 'text' : 'password'}
          label="Clave Temporal"
          placeholder="Ingrese clave temporal"
          error={errors.tempPassword?.message}
          disabled={setupMutation.isPending}
          autoComplete="current-password"
          rightElement={makePasswordToggle(showTempPassword, setShowTempPassword, 'clave temporal')}
          required
          {...register('tempPassword')}
        />

        <SwissInput
          id="newPassword"
          type={showNewPassword ? 'text' : 'password'}
          label="Nueva Clave"
          placeholder="Nueva contraseña"
          error={errors.newPassword?.message}
          disabled={setupMutation.isPending}
          autoComplete="new-password"
          rightElement={makePasswordToggle(showNewPassword, setShowNewPassword, 'nueva clave')}
          required
          {...register('newPassword', {
            // Cambiar la clave después de confirmarla vuelve a comparar ambas.
            onChange: () => getValues('confirmPassword') && trigger('confirmPassword'),
          })}
        />

        <PasswordStrengthMeter password={newPasswordValue || ''} />

        <SwissInput
          id="confirmPassword"
          type={showConfirmPassword ? 'text' : 'password'}
          label="Confirmar Clave"
          placeholder="Repita contraseña"
          error={errors.confirmPassword?.message}
          disabled={setupMutation.isPending}
          autoComplete="new-password"
          rightElement={makePasswordToggle(showConfirmPassword, setShowConfirmPassword, 'confirmación de clave')}
          required
          {...register('confirmPassword')}
        />
        {!errors.confirmPassword && <FieldStatus status={matchStatus(watchedNewPassword, confirmValue)} />}
      </div>

      <Button variant="danger" size="lg"
        type="submit"
        disabled={setupMutation.isPending} className="w-full mt-4"
      >
        {setupMutation.isPending ? (
          <Spinner size="md" label="" />
        ) : (
          <>
            Actualizar e Ingresar
            <ArrowRight className="w-4 h-4" />
          </>
        )}
      </Button>
    </form>
  )
}
