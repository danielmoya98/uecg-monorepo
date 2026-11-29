import { useState, useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useNavigate } from '@tanstack/react-router'
import { Eye, EyeOff, LockKeyhole, Mail, QrCode, ShieldCheck, Sparkles, ArrowRight } from 'lucide-react'

import { SwissInput } from '@/shared/ui/swiss-input'
import {
  loginSchema,
  type LoginFormValues,
} from '../schemas/auth.schema'
import { useLogin } from '../hooks/use-login'
import { AuthService } from '../api/auth.service'
import { QrLoginPanel } from './qr-login-panel'
import { ForgotPasswordModal } from './forgot-password-modal'
import { Spinner, Button, IconButton } from '@/shared/ui'

export function LoginForm() {
  const loginMutation = useLogin()
  const navigate = useNavigate()
  const [showPassword, setShowPassword] = useState(false)
  const [activeTab, setActiveTab] = useState<'CREDENTIALS' | 'QR'>('CREDENTIALS')
  const [isUninitialized, setIsUninitialized] = useState(false)
  const [isForgotPasswordOpen, setIsForgotPasswordOpen] = useState(false)
  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  })

  useEffect(() => {
    let mounted = true
    AuthService.getSystemStatus()
      .then((status) => {
        if (mounted && !status.isInitialized) {
          setIsUninitialized(true)
          navigate({ to: '/setup-wizard' })
        }
      })
      .catch(() => {})
    return () => {
      mounted = false
    }
  }, [navigate])

  const onSubmit = (data: LoginFormValues) => {
    loginMutation.mutate({
      email: data.email.trim().toLowerCase(),
      password: data.password,
    })
  }

  const togglePasswordVisibility = () => {
    setShowPassword((prev) => !prev)
  }

  const passwordRightElement = (
    <IconButton label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'} size="xs"
      onClick={togglePasswordVisibility}
      disabled={loginMutation.isPending}
    >
      {showPassword ? (
        <EyeOff className="w-4 h-4" strokeWidth={2} />
      ) : (
        <Eye className="w-4 h-4" strokeWidth={2} />
      )}
    </IconButton>
  )

  return (
    <div className="flex w-full flex-col gap-6">
      {isUninitialized && (
        <div className="p-3 bg-blue-50 border border-uecg-blue text-uecg-blue flex items-center justify-between gap-3 animate-in fade-in duration-300">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 shrink-0" />
            <span className="text-micro font-black uppercase tracking-wider">
              Sistema sin inicializar
            </span>
          </div>
          <Button variant="primary" size="sm"
            onClick={() => navigate({ to: '/setup-wizard' })}
          >
            Setup Wizard <ArrowRight className="w-3 h-3" />
          </Button>
        </div>
      )}

      <header className="mb-2 border-b border-uecg-line pb-5">
        <div className="flex items-center gap-2 mb-2 text-uecg-blue">
          <ShieldCheck
            className="w-4 h-4"
            strokeWidth={2.5}
          />

          <span className="text-micro font-black uppercase tracking-widest">
            Portal de Acceso
          </span>
        </div>

        <h2 className="text-3xl font-black tracking-tighter uppercase text-uecg-dark leading-none">
          Identificación
        </h2>

        {/* SELECTOR DE PESTAÑAS SUIZO */}
        <div className="grid grid-cols-2 gap-2 mt-4 bg-gray-100 p-1 border border-uecg-line">
          <button
            type="button"
            onClick={() => setActiveTab('CREDENTIALS')}
            className={`py-2 px-3 text-micro font-black uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer ${
              activeTab === 'CREDENTIALS'
                ? 'bg-white text-uecg-dark shadow-sm border border-uecg-line'
                : 'text-uecg-gray hover:text-uecg-dark'
            }`}
          >
            <Mail className="w-3.5 h-3.5" /> Credenciales
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('QR')}
            className={`py-2 px-3 text-micro font-black uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer ${
              activeTab === 'QR'
                ? 'bg-white text-uecg-dark shadow-sm border border-uecg-line'
                : 'text-uecg-gray hover:text-uecg-dark'
            }`}
          >
            <QrCode className="w-3.5 h-3.5" /> Acceso QR
          </button>
        </div>
      </header>

      {activeTab === 'CREDENTIALS' ? (
        <form
          onSubmit={handleSubmit(onSubmit)}
          className="flex w-full flex-col gap-6"
          noValidate
        >
          <div className="flex flex-col gap-5">
            <SwissInput
              id="email"
              type="email"
              label="Correo Institucional"
              placeholder="ejemplo@uecg.edu.bo"
              className="font-bold text-xs bg-gray-50 focus:bg-white transition-colors"
              error={errors.email?.message}
              disabled={loginMutation.isPending}
              autoComplete="username"
              inputMode="email"
              required
              {...register('email')}
            />

            <SwissInput
              id="password"
              type={showPassword ? 'text' : 'password'}
              label="Contraseña"
              placeholder="••••••••"
              className="font-mono tracking-widest text-lg bg-gray-50 focus:bg-white transition-colors"
              error={errors.password?.message}
              disabled={loginMutation.isPending}
              autoComplete="current-password"
              rightElement={passwordRightElement}
              required
              {...register('password')}
            />

            <div className="flex justify-end -mt-2">
              <button
                type="button"
                onClick={() => setIsForgotPasswordOpen(true)}
                className="text-micro font-bold text-uecg-gray hover:text-uecg-blue transition-colors uppercase tracking-wider cursor-pointer"
              >
                ¿Olvidaste tu contraseña?
              </button>
            </div>
          </div>

          <Button variant="dark" size="lg"
            type="submit"
            disabled={loginMutation.isPending} className="w-full mt-4"
          >
            {loginMutation.isPending ? (
              <Spinner size="md" label="" />
            ) : (
              <LockKeyhole className="w-4 h-4" />
            )}

            {loginMutation.isPending ? 'Validando...' : 'Autorizar Ingreso'}
          </Button>
        </form>
      ) : (
        <QrLoginPanel />
      )}

      {/* MODAL DE RECUPERACIÓN DE CONTRASEÑA */}
      <ForgotPasswordModal
        isOpen={isForgotPasswordOpen}
        onClose={() => setIsForgotPasswordOpen(false)}
        onSuccess={(recoveredEmail) => {
          setValue('email', recoveredEmail)
          setValue('password', '')
        }}
      />
    </div>
  )
}
