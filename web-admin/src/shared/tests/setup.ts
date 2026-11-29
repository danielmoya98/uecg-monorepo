import '@testing-library/jest-dom'
import { createElement, type ReactNode } from 'react'
import { vi } from 'vitest'

/**
 * Los componentes de página (breadcrumbs, botones con navegación) usan TanStack
 * Router. En pruebas unitarias no hay router montado: se reemplazan solo los
 * hooks y `Link` por versiones inertes, conservando el resto del paquete.
 * Un test puede definir su propio `vi.mock('@tanstack/react-router')` y sobrescribirlo.
 */
vi.mock('@tanstack/react-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@tanstack/react-router')>()
  const navigate = vi.fn()
  return {
    ...actual,
    Link: ({ children, to, ...rest }: { children?: ReactNode; to?: string } & Record<string, unknown>) =>
      createElement(
        'a',
        { href: typeof to === 'string' ? to : '#', className: rest.className as string | undefined },
        children as ReactNode,
      ),
    useNavigate: () => navigate,
    useRouter: () => ({ navigate, history: { back: vi.fn() }, invalidate: vi.fn() }),
    useLocation: () => ({ pathname: '/', search: {}, hash: '' }),
    useRouterState: ({ select }: { select?: (s: unknown) => unknown } = {}) => {
      const state = { location: { pathname: '/', search: {}, hash: '' }, status: 'idle', matches: [] }
      return select ? select(state) : state
    },
    useRouteContext: () => ({ can: () => true, user: null }),
  }
})

/**
 * La app usa `m.*` + <LazyMotion> (el motor se carga aparte). Las pruebas montan componentes
 * sueltos, sin LazyMotion: aquí `m` usa el motor completo para que las animaciones de salida
 * (AnimatePresence) terminen igual que en la app.
 */
vi.mock('framer-motion', async (importOriginal) => {
  const actual = await importOriginal<typeof import('framer-motion')>()
  return { ...actual, m: actual.motion }
})
