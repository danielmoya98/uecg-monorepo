import type { FileRoutesByTo } from '@/routeTree.gen'

/** Rutas reales de la app (generadas por TanStack Router): un error de tipeo no compila. */
export type AppPath = keyof FileRoutesByTo
