import { toast } from 'sonner'

const ACCESS_DENIED_TOAST_ID = 'access-denied'

/**
 * Avisa que la ruta no está permitida para el rol. Usa un id fijo para que la
 * guardia no apile el mismo aviso si se evalúa dos veces, y espera un instante
 * para que el aviso no se pierda cuando la ruta se abre directamente (antes de
 * que el contenedor de avisos esté montado).
 */
export function notifyAccessDenied(message: string) {
  setTimeout(() => toast.error(message, { id: ACCESS_DENIED_TOAST_ID }), 150)
}
