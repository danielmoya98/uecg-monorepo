import { createFileRoute, lazyRouteComponent, redirect } from '@tanstack/react-router'
import { AuthService } from '@/features/auth/api/auth.service'

export const Route = createFileRoute('/')({
  beforeLoad: async ({ context }) => {
    // Con la sesión guardada (pestaña cerrada y vuelta a abrir) no se muestra el
    // login: se entra directo. Si ya expiró, la primera petición devuelve 401 y
    // la sesión se cierra como siempre.
    if (context.isAuthenticated) {
      throw redirect({ to: '/dashboard' })
    }

    let status: { isInitialized: boolean; hasUsers: boolean; hasInstitution: boolean } | null = null
    try {
      status = await AuthService.getSystemStatus()
    } catch {
      // API no disponible o arrancando en frío
    }

    if (status && !status.isInitialized) {
      throw redirect({
        to: '/setup-wizard',
      })
    }
  },
  // El formulario (y sus esquemas zod) se descarga solo al mostrar el login.
  component: lazyRouteComponent(() => import('@/features/auth/pages/login-page'), 'LoginPage'),
})


