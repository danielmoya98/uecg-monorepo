import type { ReactNode } from 'react'

import { QueryProvider } from './query-provider'
import { HelmetProvider } from './helmet-provider'
import { ErrorProvider } from './error-provider'
import { ThemeProvider } from "./theme-provider";

interface Props {
  children: ReactNode
}

export function AppProviders({ children }: Props) {
  return (
    <ErrorProvider>
      <HelmetProvider>
        <ThemeProvider>
          <QueryProvider>{children}</QueryProvider>
        </ThemeProvider>
      </HelmetProvider>
    </ErrorProvider>
  )
}
