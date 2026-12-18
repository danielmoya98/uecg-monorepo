import { LazyMotion, MotionConfig } from 'framer-motion'
import { ErrorBoundary } from 'react-error-boundary'
import { Toaster, toast } from 'sonner'
import { QueryProvider } from './providers/query-provider'
import { ThemeProvider, useTheme } from './providers/theme-provider'
import { AppRouter } from './router/router'
import { ConfirmDialogHost, TooltipProvider, UnsavedChangesDialog } from '@/shared/ui'
import { SuccessCheck } from '@/shared/ui/success-check'
import { ConnectionBanner } from '@/shared/ui/connection-banner'
import { ErrorScreen } from '@/shared/ui/route-error'
import { installToastSounds } from '@/shared/lib/ui-sounds'
import { framerReducedMotion, useMotionPreference } from '@/shared/lib/motion-preference'
import { PdfPreviewDialog } from '@/shared/ui/pdf-preview-dialog'

/** El motor de animación se descarga aparte (no infla el bundle inicial). */
// Cada tipo de aviso (éxito, error, advertencia, info) suena distinto; se puede silenciar en Apariencia.
installToastSounds(toast)

const loadMotionFeatures = () => import('./providers/motion-features').then((mod) => mod.default)

/** Notificaciones con los tokens del tema (claro u oscuro). */
function ThemedToaster() {
  const { theme } = useTheme()
  return (
    <Toaster
      theme={theme}
      position="bottom-right"
      icons={{ success: <SuccessCheck /> }}
      toastOptions={{
        className:
          '!rounded-none !border !border-uecg-line !bg-uecg-elevated !text-uecg-text !font-sans !font-bold !uppercase !tracking-widest !shadow-uecg',
      }}
    />
  )
}

export function App() {
  const motionPreference = useMotionPreference((s) => s.preference)
  return (
      <ThemeProvider>
        {/* Animaciones: preferencia personal (Preferencias → Animaciones); por defecto sigue al sistema. */}
        <MotionConfig reducedMotion={framerReducedMotion(motionPreference)}>
          {/* strict: un `motion.*` suelto fallaría en desarrollo en vez de volver a cargar todo el motor. */}
          <LazyMotion features={loadMotionFeatures} strict>
          <TooltipProvider>
            <QueryProvider>
              {/* Red de seguridad global: un fallo fuera de las rutas no deja la pantalla en blanco. */}
              <ErrorBoundary
                fallbackRender={({ error, resetErrorBoundary }) => (
                  <ErrorScreen error={error} onRetry={resetErrorBoundary} fullscreen />
                )}
              >
                <AppRouter />
              </ErrorBoundary>
              <ConnectionBanner />
              <ThemedToaster />
              {/* Diálogos de confirmación y motivo (confirm() / prompt() del kit). */}
              <ConfirmDialogHost />
              {/* «Tienes cambios sin guardar» (drawers, navegación y cierre de pestaña). */}
              <UnsavedChangesDialog />
              {/* Visor previo de reportes PDF (nada se descarga solo). */}
              <PdfPreviewDialog />
            </QueryProvider>
          </TooltipProvider>
          </LazyMotion>
        </MotionConfig>
      </ThemeProvider>
  )
}
