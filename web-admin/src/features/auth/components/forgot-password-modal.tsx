import { useState } from 'react'
import { m, AnimatePresence } from 'framer-motion'
import { X, KeyRound, ArrowRight, CheckCircle2 } from 'lucide-react'
import { toast } from 'sonner'
import { SwissInput } from '@/shared/ui/swiss-input'
import { AuthService } from '../api/auth.service'
import { Spinner, Button, IconButton } from '@/shared/ui'
import { asApiError, apiErrorMessage } from '@/shared/api/api-error'

interface ForgotPasswordModalProps {
  isOpen: boolean
  onClose: () => void
  onSuccess?: (email: string) => void
}

export function ForgotPasswordModal({
  isOpen,
  onClose,
  onSuccess,
}: ForgotPasswordModalProps) {
  const [step, setStep] = useState<1 | 2>(1)
  const [identifier, setIdentifier] = useState('')
  const [code, setCode] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [isLoading, setIsLoading] = useState(false)

  const handleClose = () => {
    setStep(1)
    setIdentifier('')
    setCode('')
    setNewPassword('')
    setConfirmPassword('')
    onClose()
  }

  // Paso 1: Solicitar código OTP
  const handleRequestCode = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!identifier.trim()) {
      toast.error('Ingrese su correo electrónico o Cédula de Identidad.')
      return
    }

    setIsLoading(true)
    try {
      await AuthService.forgotPassword(identifier.trim().toLowerCase())
      toast.success('Si la cuenta existe, se ha enviado un código de 6 dígitos.')
      setStep(2)
    } catch {
      toast.error('No se pudo procesar la solicitud de recuperación.')
    } finally {
      setIsLoading(false)
    }
  }

  // Paso 2: Restablecer contraseña con código
  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!code.trim() || code.trim().length < 6) {
      toast.error('El código debe contener al menos 6 dígitos.')
      return
    }
    if (newPassword.length < 8) {
      toast.error('La nueva contraseña debe tener al menos 8 caracteres.')
      return
    }
    if (newPassword !== confirmPassword) {
      toast.error('Las contraseñas ingresadas no coinciden.')
      return
    }

    setIsLoading(true)
    try {
      await AuthService.resetPassword(
        identifier.trim().toLowerCase(),
        code.trim(),
        newPassword,
      )
      toast.success('¡Contraseña restablecida exitosamente! Ya puede iniciar sesión.')
      if (onSuccess) onSuccess(identifier.trim().toLowerCase())
      handleClose()
    } catch (caught) {
      const err = asApiError(caught);
      const msg = apiErrorMessage(err, 'Código expirado o inválido.')
      toast.error(msg)
    } finally {
      setIsLoading(false)
    }
  }

  if (!isOpen) return null

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        {/* Fondo oscurecido con desenfoque */}
        <m.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={handleClose}
          className="fixed inset-0 bg-uecg-dark/75 backdrop-blur-xs"
        />

        {/* Modal Suizo */}
        <m.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
          className="relative w-full max-w-md bg-white border-2 border-uecg-dark shadow-2xl p-6 md:p-8 z-10 select-none"
        >
          {/* Botón cerrar */}
          <IconButton label="Cerrar modal" size="xs"
            onClick={handleClose} className="absolute top-4 right-4"
          >
            <X className="w-5 h-5" />
          </IconButton>

          {/* Cabecera */}
          <div className="mb-6 border-b border-uecg-line pb-4">
            <div className="flex items-center gap-2 mb-1.5 text-uecg-blue">
              <KeyRound className="w-4 h-4" />
              <span className="text-micro font-mono tracking-widest uppercase font-bold">
                RECUPERACIÓN INSTITUCIONAL
              </span>
            </div>
            <h3 className="text-xl font-black uppercase tracking-tight text-uecg-dark">
              {step === 1 ? 'Restablecer Clave' : 'Ingresar Código OTP'}
            </h3>
            <p className="text-xs text-uecg-gray mt-1 leading-relaxed">
              {step === 1
                ? 'Ingrese su correo institucional o cédula de identidad para recibir el código de verificación.'
                : `Se envió un código de 6 dígitos. Ingréselo junto a su nueva contraseña.`}
            </p>
            {step === 1 && (
              <p className="mt-3 border-l-2 border-uecg-blue bg-blue-50/60 px-3 py-2 text-caption leading-relaxed text-uecg-gray">
                ¿Eres personal del colegio (portero, docente) y no tienes un correo de recuperación?
                Pide a Dirección que restablezca tu contraseña: te entregarán una temporal que
                cambiarás al ingresar.
              </p>
            )}
          </div>

          {/* PASO 1: Ingreso de identificador */}
          {step === 1 ? (
            <form onSubmit={handleRequestCode} className="space-y-5">
              <SwissInput
                id="reset-identifier"
                label="Correo Institucional o C.I."
                placeholder="ej. julieta.arcienega@uecg.edu.bo o 16572110"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                disabled={isLoading}
                required
                className="font-bold text-xs bg-gray-50 focus:bg-white"
              />

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={handleClose}
                  className="px-4 py-2 text-micro font-bold uppercase tracking-wider text-uecg-gray hover:text-uecg-dark cursor-pointer"
                >
                  Cancelar
                </button>
                <Button variant="dark" size="lg"
                  type="submit"
                  disabled={isLoading}
                >
                  {isLoading ? (
                    <Spinner size="sm" label="" />
                  ) : (
                    <ArrowRight className="w-3.5 h-3.5" />
                  )}
                  {isLoading ? 'Enviando...' : 'Continuar'}
                </Button>
              </div>
            </form>
          ) : (
            /* PASO 2: Ingreso de código OTP y nueva contraseña */
            <form onSubmit={handleResetPassword} className="space-y-4">
              <SwissInput
                id="reset-code"
                label="Código OTP (6 dígitos)"
                placeholder="123456"
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                disabled={isLoading}
                required
                className="font-mono text-center tracking-[0.5em] font-black text-lg bg-gray-50 focus:bg-white"
              />

              <SwissInput
                id="reset-new-password"
                type="password"
                label="Nueva Contraseña"
                placeholder="••••••••"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                disabled={isLoading}
                required
                className="font-mono tracking-widest text-sm bg-gray-50 focus:bg-white"
              />

              <SwissInput
                id="reset-confirm-password"
                type="password"
                label="Confirmar Nueva Contraseña"
                placeholder="••••••••"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                disabled={isLoading}
                required
                className="font-mono tracking-widest text-sm bg-gray-50 focus:bg-white"
              />

              <div className="flex items-center justify-between pt-3">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  disabled={isLoading}
                  className="px-3 py-2 text-micro font-bold uppercase tracking-wider text-uecg-gray hover:text-uecg-dark cursor-pointer"
                >
                  Volver
                </button>
                <Button variant="primary" size="lg"
                  type="submit"
                  disabled={isLoading}
                >
                  {isLoading ? (
                    <Spinner size="sm" label="" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  )}
                  {isLoading ? 'Actualizando...' : 'Restablecer Clave'}
                </Button>
              </div>
            </form>
          )}
        </m.div>
      </div>
    </AnimatePresence>
  )
}
