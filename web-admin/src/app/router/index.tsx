import { createFileRoute, lazyRouteComponent, Navigate, redirect } from '@tanstack/react-router'
import { AuthService } from '@/features/auth/api/auth.service'
import { useAuthStore } from '@/features/auth/store/auth.store'

// El formulario (y sus esquemas zod) se descarga solo al mostrar el login.
const LoginPage = lazyRouteComponent(() => import('@/features/auth/pages/login-page'), 'LoginPage')

export const Route = createFileRoute('/')({
  beforeLoad: async () => {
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
  component: IndexPage,
})

/**
 * Con la sesión guardada (pestaña cerrada y vuelta a abrir) no se muestra el
 * login: se entra directo al panel. Se hace aquí y no con `redirect` en
 * beforeLoad: al iniciar sesión el router se re-evalúa con la pantalla de login
 * montada, y un redirect en ese momento dejaba la pantalla de error («undefined»).
 * Si la sesión ya expiró, la primera petición devuelve 401 y se cierra como siempre.
 */
function IndexPage() {
  const isAuthenticated = useAuthStore((state) => !!state.user)
  if (isAuthenticated) return <Navigate to="/dashboard" replace />
  return <LoginPage />
}
