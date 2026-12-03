import { QueryClientProvider } from '@tanstack/react-query'

import type { ReactNode } from 'react'
import { ReactQueryDevtools } from '@tanstack/react-query-devtools'
import { queryClient } from './query-client'

const SHOW_DEVTOOLS = import.meta.env.DEV && import.meta.env.VITE_QUERY_DEVTOOLS === 'true'

interface Props {
  children: ReactNode
}

export function QueryProvider({ children }: Props) {
  return (
    <QueryClientProvider client={queryClient}>
      {children}
      {/* Solo si se pide (VITE_QUERY_DEVTOOLS=true): no aparece en demos ni capturas. */}
      {SHOW_DEVTOOLS && <ReactQueryDevtools initialIsOpen={false} />}
    </QueryClientProvider>
  )
}
