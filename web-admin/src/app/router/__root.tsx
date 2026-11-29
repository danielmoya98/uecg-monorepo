import { Outlet, createRootRouteWithContext } from '@tanstack/react-router'
import type { AuthUser } from '@/features/auth/types/auth.types'
import { NotFoundScreen } from '@/shared/ui/route-error'

// 🛡️ Tipamos el ecosistema completo de seguridad en memoria viva
interface MyRouterContext {
  isAuthenticated: boolean
  user: AuthUser | null
  can: (action: string, subject: string) => boolean
  canAny: (requirements: { action: string; subject: string }[]) => boolean
}

export const Route = createRootRouteWithContext<MyRouterContext>()({
  component: RootComponent,
  // Ruta inexistente fuera del panel (sin layout): pantalla completa con el fondo del tema.
  notFoundComponent: () => (
    <div className="min-h-dvh bg-uecg-bg flex items-center justify-center">
      <NotFoundScreen withSearch={false} />
    </div>
  ),
})

function RootComponent() {
  return <Outlet />
}
