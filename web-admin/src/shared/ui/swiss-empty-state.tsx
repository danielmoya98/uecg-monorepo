import React from 'react'
import { Link } from '@tanstack/react-router'
import { AlertTriangle, FileText, FilterX, Inbox, Lock, Settings2, type LucideIcon } from 'lucide-react'
import { Button } from './button'
import { buttonClasses } from './button-styles'

/**
 * Las cuatro situaciones de una lista vacía (DECISIONES_UX §15.2), cada una con su acción:
 *  - no-data:        todavía no hay registros (primer uso) → crear / importar.
 *  - no-results:     hay registros, pero los filtros no dejan ver ninguno → limpiar filtros.
 *  - not-configured: falta configurar algo antes (cursos, períodos, gestión) → ir a configurarlo.
 *  - no-permission:  el rol no puede ver esto → a quién pedirlo.
 *  - error:          no se pudo cargar → reintentar.
 */
export type EmptyStateVariant = 'no-data' | 'no-results' | 'not-configured' | 'no-permission' | 'error'

export interface EmptyStateAction {
  label: string
  onClick?: () => void
  /** Ruta del panel: la acción se vuelve un enlace (p. ej. «Ir a Cursos»). */
  to?: string
  icon?: React.ReactNode
}

export interface SwissEmptyStateProps {
  variant?: EmptyStateVariant
  icon?: LucideIcon
  title?: string
  description?: string
  /** Acción principal: «Registrar…», «Ir a Cursos», «Reintentar». */
  action?: EmptyStateAction
  /** Solo en `no-results`: agrega el botón «Limpiar filtros». */
  onClearFilters?: () => void
  /** Botón propio (compatibilidad con los usos anteriores). */
  actionButton?: React.ReactNode
  className?: string
}

const DEFAULTS: Record<EmptyStateVariant, { icon: LucideIcon; title: string; description: string }> = {
  'no-data': { icon: Inbox, title: 'Todavía no hay registros', description: 'Cuando se registre el primero, aparecerá aquí.' },
  'no-results': {
    icon: FilterX,
    title: 'Ningún resultado con estos filtros',
    description: 'Prueba con otra búsqueda o quita algún filtro.',
  },
  'not-configured': {
    icon: Settings2,
    title: 'Falta configurar este módulo',
    description: 'Completa la configuración para empezar a usarlo.',
  },
  'no-permission': {
    icon: Lock,
    title: 'Tu rol no tiene acceso a esta sección',
    description: 'Si lo necesitas para tu trabajo, pide el permiso a Dirección o al administrador del sistema.',
  },
  error: { icon: AlertTriangle, title: 'No se pudo cargar', description: 'Revisa la conexión con el servidor e inténtalo de nuevo.' },
}

export function SwissEmptyState({
  variant,
  icon,
  title,
  description,
  action,
  onClearFilters,
  actionButton,
  className = '',
}: SwissEmptyStateProps) {
  // Sin variante se mantiene el aspecto anterior («sin resultados» genérico).
  const base = variant ? DEFAULTS[variant] : { icon: FileText, title: 'Búsqueda sin resultados', description: 'No se encontraron registros para los filtros actuales.' }
  const Icon = icon ?? base.icon
  const danger = variant === 'no-permission' || variant === 'error'
  const showClear = variant === 'no-results' && onClearFilters

  return (
    <div
      role="status"
      data-empty-variant={variant ?? 'legacy'}
      className={`flex flex-col items-center justify-center py-16 sm:py-20 px-6 text-center animate-in fade-in zoom-in-95 duration-200 ${className}`}
    >
      {/* Composición abstracta en marca de agua */}
      <div aria-hidden="true" className="relative w-24 h-24 mb-6 pointer-events-none select-none opacity-80">
        <div className="absolute top-0 left-0 w-16 h-16 border-4 border-uecg-line rounded-none rotate-12" />
        <div className="absolute bottom-0 right-0 w-12 h-12 bg-uecg-surface -rotate-12" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-uecg-card p-3 shadow-sm border border-uecg-line">
          <Icon className={`w-6 h-6 ${danger ? 'text-rose-600' : 'text-uecg-gray'}`} strokeWidth={1.5} />
        </div>
      </div>

      <h3 className="font-black uppercase tracking-widest text-xs text-uecg-text mb-1">{title ?? base.title}</h3>
      <p className="text-micro font-bold uppercase tracking-widest text-uecg-gray max-w-sm leading-relaxed">
        {description ?? base.description}
      </p>

      {(action || showClear || actionButton) && (
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          {showClear && (
            <Button variant={action ? 'secondary' : 'primary'} size="sm" onClick={onClearFilters}>
              <FilterX className="w-3.5 h-3.5" aria-hidden="true" /> Limpiar filtros
            </Button>
          )}
          {action &&
            (action.to ? (
              <Link to={action.to} className={buttonClasses('primary', 'sm')}>
                {action.icon}
                {action.label}
              </Link>
            ) : (
              <Button variant="primary" size="sm" onClick={action.onClick}>
                {action.icon}
                {action.label}
              </Button>
            ))}
          {actionButton}
        </div>
      )}
    </div>
  )
}

/**
 * Estado vacío de una lista con filtros: elige solo entre «sin resultados» (hay filtros
 * activos → limpiar) y «sin datos» (primer uso → crear).
 */
export function ListEmptyState({
  filtered,
  onClearFilters,
  entity,
  createAction,
  icon,
  noDataDescription,
}: {
  /** ¿Hay búsqueda o filtros aplicados? */
  filtered: boolean
  onClearFilters?: () => void
  /** Nombre en plural, en minúscula: «estudiantes», «materias». */
  entity: string
  createAction?: EmptyStateAction
  icon?: LucideIcon
  noDataDescription?: string
}) {
  if (filtered) {
    return (
      <SwissEmptyState
        variant="no-results"
        title="Ningún resultado con estos filtros"
        description={`Ningún registro de ${entity} coincide con la búsqueda o los filtros aplicados.`}
        onClearFilters={onClearFilters}
      />
    )
  }
  return (
    <SwissEmptyState
      variant="no-data"
      icon={icon}
      title={`Todavía no hay ${entity}`}
      description={noDataDescription ?? `Cuando se registre el primero, aparecerá aquí.`}
      action={createAction}
    />
  )
}

export default SwissEmptyState
