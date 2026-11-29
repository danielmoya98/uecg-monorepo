import { QueryClient } from '@tanstack/react-query'

/** Cliente único de React Query (auth.service lo limpia al cerrar sesión). */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 1000 * 60, // 1 minuto (o los 5 minutos que decidas para producción)
      refetchOnWindowFocus: false,
    },
  },
})

