import { m, AnimatePresence } from 'framer-motion'
import { X, KeyRound, ShieldCheck } from 'lucide-react'
import { Button, IconButton } from '@/shared/ui'

interface ForgotPasswordModalProps {
  isOpen: boolean
  onClose: () => void
}

const STEPS = [
  'Acércate a Dirección (o Secretaría) con tu carnet de identidad.',
  'Restablecen tu contraseña desde Usuarios y te entregan una clave temporal.',
  'Al ingresar con la clave temporal, el sistema te pide crear una nueva.',
]

/**
 * Recuperación de acceso sin correo: la plataforma no envía códigos por e-mail.
 * La clave la restablece Dirección (Usuarios › Restablecer clave) y el usuario
 * la cambia en su primer ingreso.
 */
export function ForgotPasswordModal({ isOpen, onClose }: ForgotPasswordModalProps) {
  if (!isOpen) return null

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <m.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 bg-uecg-dark/75 backdrop-blur-xs"
        />

        <m.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="forgot-title"
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
          className="relative w-full max-w-md bg-white border-2 border-uecg-dark shadow-2xl p-6 md:p-8 z-10"
        >
          <IconButton label="Cerrar" size="xs" onClick={onClose} className="absolute top-4 right-4">
            <X className="w-5 h-5" />
          </IconButton>

          <div className="mb-6 border-b border-uecg-line pb-4">
            <div className="flex items-center gap-2 mb-1.5 text-uecg-blue">
              <KeyRound className="w-4 h-4" />
              <span className="text-micro tabular-nums tracking-widest uppercase font-bold">Recuperación de acceso</span>
            </div>
            <h3 id="forgot-title" className="text-xl font-black uppercase tracking-tight text-uecg-dark">
              ¿Olvidaste tu contraseña?
            </h3>
            <p className="text-xs text-uecg-gray mt-1 leading-relaxed">
              Por seguridad, la contraseña la restablece Dirección del colegio. No se envían códigos por correo.
            </p>
          </div>

          <ol className="space-y-3">
            {STEPS.map((step, i) => (
              <li key={step} className="flex gap-3 text-sm text-uecg-text leading-relaxed">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center bg-uecg-dark text-white text-micro font-black">
                  {i + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>

          <p className="mt-5 flex items-start gap-2 border-l-2 border-uecg-blue bg-blue-50/60 px-3 py-2 text-caption leading-relaxed text-uecg-gray">
            <ShieldCheck className="w-4 h-4 shrink-0 text-uecg-blue mt-0.5" aria-hidden="true" />
            Estudiantes y tutores también pueden pedir el restablecimiento a Dirección; luego cambian la clave en la
            app.
          </p>

          <div className="flex justify-end pt-6">
            <Button variant="dark" size="lg" onClick={onClose}>
              Entendido
            </Button>
          </div>
        </m.div>
      </div>
    </AnimatePresence>
  )
}
