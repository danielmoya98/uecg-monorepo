import { PowerOff, UserCheck, Key } from 'lucide-react'
import type { ReactNode } from 'react'
import { Spinner, Button } from '@/shared/ui'

interface UserActionConfirmProps {
  mode: 'delete' | 'reactivate' | 'reset'
  fullName: string
  onCancel: () => void
  onConfirm: () => void
  isSubmitting: boolean
  isGeneratingPDF?: boolean
  /** Contenido extra antes de los botones (p. ej. el traspaso al inactivar). */
  children?: ReactNode
  /** Texto del botón de confirmar, si cambia según lo elegido. */
  confirmText?: string
}

export default function UserActionConfirm({
  mode,
  fullName,
  onCancel,
  onConfirm,
  isSubmitting,
  isGeneratingPDF,
  children,
  confirmText,
}: UserActionConfirmProps) {
  const isProcessing = isSubmitting || isGeneratingPDF

  const config = {
    delete: {
      icon: PowerOff,
      iconColor: 'text-red-600',
      title: '¿INACTIVAR CUENTA DE ACCESO?',
      subtitle:
        'Esta acción revocará inmediatamente las sesiones activas del usuario e impedirá su ingreso a la plataforma, conservando todo su historial académico y auditoría intactos.',
      btnText: 'Inactivar Cuenta',
      btnClass:
        'bg-uecg-dark text-white hover:bg-red-600 border border-uecg-dark hover:border-red-600',
    },
    reactivate: {
      icon: UserCheck,
      iconColor: 'text-uecg-blue',
      title: '¿REACTIVAR CUENTA DE USUARIO?',
      subtitle:
        'Se restablecerán las credenciales y el acceso completo a la plataforma institucional para el titular con sus roles y permisos asignados.',
      btnText: 'Reactivar Cuenta',
      btnClass:
        'bg-uecg-dark text-white hover:bg-uecg-blue border border-uecg-dark hover:border-uecg-blue',
    },
    reset: {
      icon: Key,
      iconColor: 'text-uecg-blue',
      title: '¿RESTAURAR CREDENCIALES?',
      subtitle:
        'Se generará una contraseña temporal aleatoria de primer ingreso y se abrirá para ver o descargar la Credencial Oficial en formato PDF para el titular.',
      btnText: 'Generar Nueva Clave',
      btnClass:
        'bg-uecg-blue text-white hover:bg-uecg-dark border border-uecg-blue hover:border-uecg-dark',
    },
  }[mode]

  const { icon: Icon, iconColor, title, subtitle, btnText, btnClass } = config

  return (
    <div className="flex flex-col gap-5">
      <div className="border border-uecg-line bg-gray-50 dark:bg-uecg-card/60 p-6 flex flex-col items-center text-center gap-3">
        <div className="w-12 h-12 flex items-center justify-center bg-white dark:bg-uecg-surface border border-uecg-line dark:border-uecg-line-strong shadow-sm">
          <Icon className={`w-6 h-6 ${iconColor}`} />
        </div>
        <div>
          <h3 className="text-sm font-black uppercase tracking-tight text-uecg-dark dark:text-uecg-text">
            {title}
          </h3>
          <p className="text-xs font-black text-uecg-blue dark:text-blue-400 mt-1 uppercase tracking-widest">
            {fullName}
          </p>
        </div>
        <p className="text-micro text-uecg-gray uppercase tracking-widest leading-relaxed mt-2">
          {subtitle}
        </p>
      </div>

      {children}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-1">
        <Button variant="secondary" size="lg"
          onClick={onCancel}
          disabled={isProcessing}
        >
          Cancelar
        </Button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={isProcessing}
          className={`px-4 py-3 font-black uppercase tracking-widest text-micro transition-colors flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer outline-none shadow-sm ${btnClass}`}
        >
          {isProcessing ? (
            <>
              <Spinner size="sm" label="" /> Procesando...
            </>
          ) : (
            <>{confirmText ?? btnText}</>
          )}
        </button>
      </div>
    </div>
  )
}
