import React from 'react'
import { Link } from '@tanstack/react-router'
import { ChevronRight, type LucideIcon } from 'lucide-react'
import { SwissKbd } from './swiss-kbd'
import { useHotkey } from '../hooks/use-hotkey'
import { useNavBreadcrumbs } from '../hooks/use-nav-breadcrumbs'

export interface BreadcrumbItem {
  label: string
  href?: string
  icon?: LucideIcon
}

export interface PageHeaderProps {
  /**
   * Migas de pan propias. Si se omite (y no hay kicker), se arman solas desde el menú
   * lateral: «Categoría › Pantalla», más `trail`.
   */
  breadcrumbs?: BreadcrumbItem[]
  /** Niveles internos que siguen a la pantalla del menú (pestaña, asistente, subpantalla). */
  trail?: BreadcrumbItem[]
  /** Texto o elemento superior pequeño (Kicker / Tag) si no se usan breadcrumbs */
  kicker?: React.ReactNode
  /** Icono opcional para acompañar el kicker */
  kickerIcon?: LucideIcon
  /** Título principal de la vista en tipografía Swiss Brutalist */
  title: React.ReactNode
  /** Subtítulo o descripción opcional */
  description?: React.ReactNode
  /** Botones de acción o controles contextuales a la derecha */
  children?: React.ReactNode
  /** Clases adicionales para el contenedor */
  className?: string
}

/**
 * Cabecera unificada estándar para las vistas del web-admin (Swiss Brutalism).
 * Soporta Breadcrumbs interactivos y Kicker clásico con soporte de atajos.
 */
export function PageHeader({
  breadcrumbs: customBreadcrumbs,
  trail,
  kicker,
  kickerIcon: KickerIcon,
  title,
  description,
  children,
  className = '',
}: PageHeaderProps) {
  const navBreadcrumbs = useNavBreadcrumbs(trail)
  const breadcrumbs = customBreadcrumbs ?? (kicker ? undefined : navBreadcrumbs)
  return (
    <header
      className={`flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-uecg-line pb-6 mt-4 relative overflow-hidden ${className}`}
    >
      {/* §9: el título se ajusta (min-w-0) y las acciones conservan su ancho (shrink-0). */}
      <div className="relative z-10 flex flex-col gap-1.5 min-w-0">
        {/* BREADCRUMBS SUIZOS O KICKER */}
        {breadcrumbs && breadcrumbs.length > 0 ? (
          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 flex-wrap">
            {breadcrumbs.map((item, index) => {
              const isLast = index === breadcrumbs.length - 1
              const ItemIcon = item.icon

              return (
                <React.Fragment key={`bc-${index}`}>
                  {index > 0 && (
                    <ChevronRight
                      className="w-3 h-3 text-gray-400 dark:text-uecg-gray/70 shrink-0 select-none"
                      aria-hidden="true"
                    />
                  )}
                  {item.href && !isLast ? (
                    <Link
                      to={item.href}
                      className="text-micro font-black uppercase tracking-widest text-uecg-gray hover:text-uecg-blue dark:hover:text-blue-400 transition-colors flex items-center gap-1.5 cursor-pointer"
                    >
                      {ItemIcon && <ItemIcon className="w-3 h-3 text-uecg-blue" />}
                      {item.label}
                    </Link>
                  ) : (
                    <span
                      className={`text-micro font-black uppercase tracking-widest flex items-center gap-1.5 ${
                        isLast ? 'text-uecg-blue dark:text-blue-400' : 'text-uecg-gray'
                      }`}
                    >
                      {ItemIcon && <ItemIcon className="w-3 h-3 text-uecg-blue" />}
                      {item.label}
                    </span>
                  )}
                </React.Fragment>
              )
            })}
          </nav>
        ) : kicker ? (
          <span className="text-micro font-black uppercase tracking-widest text-uecg-blue dark:text-blue-400 flex items-center gap-2">
            {KickerIcon && <KickerIcon className="w-3.5 h-3.5" aria-hidden="true" />}
            {kicker}
          </span>
        ) : null}

        <h1 className="text-2xl sm:text-4xl mt-0.5 font-black tracking-tighter uppercase text-uecg-dark dark:text-uecg-text leading-none">
          {title}
        </h1>

        {description && (
          <p className="text-micro font-bold text-uecg-gray uppercase tracking-widest mt-1.5 max-w-prose">
            {description}
          </p>
        )}
      </div>

      {children && (
        // Si no caben en una fila, bajan alineados a la derecha y con el mismo ancho (§9.2).
        <div className="relative z-10 shrink-0 grid grid-cols-1 sm:grid-flow-col sm:auto-cols-fr sm:self-end lg:self-auto gap-3 [&>*]:w-full [&>*]:justify-center">
          {children}
        </div>
      )}
    </header>
  )
}

export interface PageHeaderButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'dark' | 'primary' | 'secondary' | 'danger'
  icon?: LucideIcon
  hotkey?: string
  isLoading?: boolean
  loadingText?: string
  children: React.ReactNode
}

import { m, type HTMLMotionProps } from 'framer-motion'
import { buttonClasses } from './button-styles'
import { Spinner } from './spinner'

export function PageHeaderButton({
  variant = 'dark',
  icon: Icon,
  hotkey,
  isLoading = false,
  loadingText,
  children,
  disabled,
  className = '',
  ...props
}: PageHeaderButtonProps) {
  // Mismos colores y estados que <Button> (tokens: claro y oscuro).
  const kitVariant = variant === 'secondary' ? 'secondary' : variant === 'danger' ? 'danger' : variant === 'primary' ? 'primary' : 'dark'
  // La tecla que se muestra también funciona: al pulsarla se hace clic en el botón.
  const buttonRef = React.useRef<HTMLButtonElement>(null)
  useHotkey(hotkey ?? '', (e) => {
    // Marca la tecla como atendida: así «?» abre la guía de la página y no la ayuda global.
    e.preventDefault()
    buttonRef.current?.click()
  }, {
    enabled: !!hotkey && hotkey.length === 1 && !disabled && !isLoading,
  })

  return (
    <m.button
      ref={buttonRef}
      type="button"
      whileHover={!disabled && !isLoading ? { y: -1 } : undefined}
      whileTap={!disabled && !isLoading ? { scale: 0.98 } : undefined}
      transition={{ type: 'spring', stiffness: 450, damping: 25 }}
      disabled={disabled || isLoading}
      aria-busy={isLoading || undefined}
      className={buttonClasses(
        kitVariant,
        'md',
        `h-auto px-4 py-3 sm:px-6 sm:py-4 text-micro sm:text-caption gap-3 shadow-sm ${isLoading ? 'cursor-wait' : ''} ${className}`,
      )}
      // Los atributos HTML del botón son compatibles con motion.button salvo los
      // manejadores de animación/arrastre, que aquí no se usan.
      {...(props as unknown as HTMLMotionProps<'button'>)}
    >
      {isLoading ? (
        <Spinner size="md" label="" />
      ) : Icon ? (
        <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
      ) : null}
      <span>{isLoading && loadingText ? loadingText : children}</span>
      {hotkey && !isLoading && (
        <SwissKbd tone={kitVariant === 'secondary' ? 'default' : 'inverse'} className="ml-1 opacity-80">
          {hotkey}
        </SwissKbd>
      )}
    </m.button>
  )
}
/**
 * Acción del encabezado que lleva a otra pantalla (Importar, Nueva inscripción): mismo
 * aspecto y tecla que `PageHeaderButton`, pero es un enlace (se puede abrir en otra pestaña).
 */
export function PageHeaderLink({
  to,
  variant = 'dark',
  icon: Icon,
  hotkey,
  children,
  className = '',
  ...props
}: {
  to: string
  variant?: PageHeaderButtonProps['variant']
  icon?: LucideIcon
  hotkey?: string
  children: React.ReactNode
  className?: string
} & Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, 'href'>) {
  const kitVariant = variant === 'secondary' ? 'secondary' : variant === 'danger' ? 'danger' : variant === 'primary' ? 'primary' : 'dark'
  const linkRef = React.useRef<HTMLAnchorElement>(null)
  useHotkey(hotkey ?? '', (e) => {
    e.preventDefault()
    linkRef.current?.click()
  }, { enabled: !!hotkey && hotkey.length === 1 })
  return (
    <Link
      ref={linkRef}
      to={to}
      className={buttonClasses(
        kitVariant,
        'md',
        `h-auto px-4 py-3 sm:px-6 sm:py-4 text-micro sm:text-caption gap-3 shadow-sm ${className}`,
      )}
      {...props}
    >
      {Icon && <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />}
      <span>{children}</span>
      {hotkey && (
        <SwissKbd tone={kitVariant === 'secondary' ? 'default' : 'inverse'} className="ml-1 opacity-80">
          {hotkey}
        </SwissKbd>
      )}
    </Link>
  )
}

export default PageHeader

