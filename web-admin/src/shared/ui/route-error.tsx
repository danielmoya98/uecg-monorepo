import { useState } from 'react'
import { Link, useRouter, type ErrorComponentProps } from '@tanstack/react-router'
import { AlertTriangle, ChevronDown, Compass, Home, RefreshCw, Sparkles, WifiOff } from 'lucide-react'
import { Button } from './button'
import { isNetworkFailure } from '@/shared/api/connection.store'
import { cn } from '@/shared/utils/cn'
import { useDocumentTitle } from '@/shared/hooks/use-document-title'

/** Tras recompilar, los trozos de código antiguos ya no existen: basta con recargar. */
const isStaleChunk = (e: unknown) =>
  /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|ChunkLoadError/i.test(
    String((e as Error)?.message ?? e),
  )

type Kind = 'chunk' | 'network' | 'forbidden' | 'unknown'
const kindOf = (e: unknown): Kind => {
  if (isStaleChunk(e)) return 'chunk'
  const status = (e as { response?: { status?: number } })?.response?.status
  if (status === 403) return 'forbidden'
  if ((e as { isAxiosError?: boolean })?.isAxiosError && isNetworkFailure(e)) return 'network'
  return 'unknown'
}

const COPY: Record<Kind, { title: string; body: string; icon: typeof AlertTriangle }> = {
  chunk: {
    title: 'Hay una versión nueva del panel',
    body: 'El sistema se actualizó mientras trabajabas. Recarga la página para usar la última versión.',
    icon: Sparkles,
  },
  network: {
    title: 'No se pudo contactar al servidor',
    body: 'El servidor escolar no respondió. Revisa que esté encendido y en la misma red, y vuelve a intentarlo.',
    icon: WifiOff,
  },
  forbidden: {
    title: 'No tienes acceso a esta sección',
    body: 'Tu rol no incluye este permiso. Si crees que es un error, pide a Dirección que revise tu rol.',
    icon: AlertTriangle,
  },
  unknown: {
    title: 'Esta pantalla tuvo un problema',
    body: 'Ocurrió un error inesperado al mostrarla. Puedes reintentar; el resto del sistema sigue funcionando.',
    icon: AlertTriangle,
  },
}

interface ErrorScreenProps {
  error: unknown
  onRetry: () => void
  /** Pantalla completa (fallo de toda la app) o dentro del área de contenido. */
  fullscreen?: boolean
}

export function ErrorScreen({ error, onRetry, fullscreen }: ErrorScreenProps) {
  const [showDetails, setShowDetails] = useState(false)
  const kind = kindOf(error)
  const { title, body, icon: Icon } = COPY[kind]
  const message = String((error as Error)?.message ?? error)

  return (
    <div
      role="alert"
      className={cn(
        'flex items-center justify-center p-6 bg-uecg-bg',
        fullscreen ? 'min-h-dvh' : 'min-h-[60vh]',
      )}
    >
      <div className="w-full max-w-lg bg-uecg-card border border-uecg-line shadow-uecg">
        <div className={cn('h-1', kind === 'chunk' ? 'bg-uecg-blue' : 'bg-red-600')} />
        <div className="p-6 sm:p-8 flex flex-col gap-5">
          <div className="flex items-start gap-4">
            <span
              className={cn(
                'w-12 h-12 shrink-0 inline-flex items-center justify-center border',
                kind === 'chunk'
                  ? 'bg-uecg-info-soft text-uecg-blue border-uecg-blue/30'
                  : 'bg-uecg-danger-soft text-uecg-danger border-uecg-danger/30',
              )}
              aria-hidden="true"
            >
              <Icon className="w-6 h-6" />
            </span>
            <div className="min-w-0">
              <h1 className="text-lg font-black uppercase tracking-tight text-uecg-text leading-tight">{title}</h1>
              <p className="mt-2 text-xs font-bold text-uecg-gray leading-relaxed">{body}</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {kind === 'chunk' ? (
              <Button variant="primary" leftIcon={<RefreshCw className="w-4 h-4" />} onClick={() => window.location.reload()}>
                Recargar página
              </Button>
            ) : (
              <Button variant="primary" leftIcon={<RefreshCw className="w-4 h-4" />} onClick={onRetry}>
                Reintentar
              </Button>
            )}
            <Button
              variant="secondary"
              leftIcon={<Home className="w-4 h-4" />}
              onClick={() => (window.location.href = '/dashboard')}
            >
              Ir al panel principal
            </Button>
          </div>

          {kind === 'unknown' && (
            <div className="border-t border-uecg-line pt-3">
              <button
                type="button"
                onClick={() => setShowDetails((v) => !v)}
                aria-expanded={showDetails}
                className="inline-flex items-center gap-1 text-micro font-black uppercase tracking-widest text-uecg-gray hover:text-uecg-text cursor-pointer"
              >
                <ChevronDown className={cn('w-3.5 h-3.5 transition-transform', showDetails && 'rotate-180')} />
                Detalle técnico
              </button>
              {showDetails && (
                <pre className="mt-2 max-h-40 overflow-auto bg-uecg-surface border border-uecg-line p-3 text-[11px] [font-family:ui-monospace,Consolas,monospace] text-uecg-text whitespace-pre-wrap break-words">
                  {message}
                </pre>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

/** Componente de error por ruta (TanStack Router): se muestra dentro del layout. */
export function RouteErrorScreen({ error, reset }: ErrorComponentProps) {
  const router = useRouter()
  return (
    <ErrorScreen
      error={error}
      onRetry={() => {
        reset()
        void router.invalidate()
      }}
    />
  )
}

/** Ruta inexistente. `withSearch`: solo dentro del panel, donde existe el buscador Ctrl+K. */
export function NotFoundScreen({ withSearch = true }: { withSearch?: boolean }) {
  useDocumentTitle('Página no encontrada')
  return (
    <div className="min-h-[60vh] flex items-center justify-center p-6">
      <div className="w-full max-w-lg text-center flex flex-col items-center gap-5">
        <span className="text-[88px] sm:text-[112px] font-black leading-none tracking-tighter text-uecg-blue/90 select-none" aria-hidden="true">
          404
        </span>
        <div>
          <h1 className="text-xl font-black uppercase tracking-tight text-uecg-text">Página no encontrada</h1>
          <p className="mt-2 text-xs font-bold text-uecg-gray leading-relaxed">
            La dirección no existe o cambió. Usa el menú o busca lo que necesitas.
          </p>
        </div>
        <div className="flex flex-wrap justify-center gap-2">
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-2 min-h-10 px-4 bg-uecg-blue text-uecg-on-blue border border-uecg-blue text-caption font-black uppercase tracking-wider hover:brightness-110"
          >
            <Home className="w-4 h-4" aria-hidden="true" /> Ir al panel principal
          </Link>
          {withSearch && (
          <button
            type="button"
            onClick={() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true }))}
            className="inline-flex items-center gap-2 min-h-10 px-4 bg-uecg-card text-uecg-text border border-uecg-line-strong text-caption font-black uppercase tracking-wider hover:border-uecg-blue hover:text-uecg-blue cursor-pointer"
          >
            <Compass className="w-4 h-4" aria-hidden="true" /> Buscar (Ctrl+K)
          </button>
          )}
        </div>
      </div>
    </div>
  )
}
