import { createRouter, RouterProvider } from '@tanstack/react-router'
import { routeTree } from '../../routeTree.gen'
import { useAuthStore } from '@/features/auth/store/auth.store'
import type { AuthUser } from '@/features/auth/types/auth.types'
import { RoutePendingIndicator } from '@/shared/ui/route-pending-indicator'
import { NotFoundScreen, RouteErrorScreen } from '@/shared/ui/route-error'

export const router = createRouter({
  routeTree,
  // Precarga código y datos de la ruta al pasar el mouse (o enfocar) un enlace:
  // al hacer clic la página ya está lista.
  defaultPreload: 'intent',
  defaultPreloadDelay: 60,
  defaultPreloadStaleTime: 30_000,
  defaultPendingComponent: RoutePendingIndicator,
  // Error de una pantalla: se muestra dentro del layout (menú y barra siguen disponibles).
  defaultErrorComponent: RouteErrorScreen,
  defaultNotFoundComponent: () => <NotFoundScreen />,
  defaultPendingMs: 150,
  defaultPendingMinMs: 0,
  context: {
    isAuthenticated: false,
    user: null,
    can: () => false,
    canAny: () => false,
  },
})

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}

export function AppRouter() {
  // 🔥 ESTADO REACTIVO: El enrutador reaccionará de forma instantánea a cualquier cambio de sesión en Zustand
  const user = useAuthStore((state) => state.user)
  const isAuthenticated = !!user

  const permissions: string[] = user?.permissions || []

  const can = (action: string, subject: string) =>
    permissions.includes(`${action}:${subject}`) || permissions.includes('manage:all:all')

  const canAny = (requirements: { action: string; subject: string }[]) =>
    requirements.some((req) => can(req.action, req.subject))

  return (
    <RouterProvider
      router={router}
      key={user?.id || 'anonymous'} // 🔥 CLAVE DE REDIBUJO: Si el ID cambia (Login/Logout), el árbol privado nace de cero
      context={{
        isAuthenticated,
        user: user as AuthUser,
        can,
        canAny,
      }}
    />
  )
}
