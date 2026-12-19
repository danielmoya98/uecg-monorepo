import { Fragment, type ReactNode } from 'react'
import { Check, type LucideIcon } from 'lucide-react'
import { cn } from '@/shared/utils/cn'

export interface StepperStep<T extends string | number = number> {
  id: T
  title: string
  subtitle?: ReactNode
  icon?: LucideIcon
  /** Listo aunque no sea anterior al actual (p. ej. el cierre, que se hace en varios días). */
  done?: boolean
  /** No aplica o todavía no está disponible. */
  muted?: boolean
  /** Estado a la derecha (solo vertical). */
  badge?: ReactNode
}

interface StepperProps<T extends string | number> {
  steps: StepperStep<T>[]
  current: T
  /** Sin él los pasos no se pueden pulsar. */
  onStepClick?: (id: T) => void
  /** Pasos a los que se puede ir pulsando (por defecto, todos). */
  canGoTo?: (id: T) => boolean
  orientation?: 'horizontal' | 'vertical'
  /** `onDark`: sobre el fondo azul institucional. */
  tone?: 'default' | 'onDark'
  /** Nombre para lectores de pantalla. */
  label?: string
  className?: string
}

/**
 * Indicador de pasos de todos los asistentes (DECISIONES_UX §15.4). En pantallas chicas los
 * pasos quedan como números y el título del actual va debajo.
 */
export function Stepper<T extends string | number>({
  steps,
  current,
  onStepClick,
  canGoTo = () => true,
  orientation = 'horizontal',
  tone = 'default',
  label = 'Pasos',
  className,
}: StepperProps<T>) {
  const currentIndex = steps.findIndex((s) => s.id === current)
  const vertical = orientation === 'vertical'
  const dark = tone === 'onDark'

  return (
    <nav
      aria-label={label}
      className={cn(
        !vertical && 'p-3 sm:p-4',
        !vertical && (dark ? 'border border-white/25 bg-black/20' : 'border-b border-uecg-line bg-uecg-surface'),
        className,
      )}
    >
      <ol
        className={cn(
          vertical ? 'divide-y divide-uecg-line border border-uecg-line bg-uecg-card' : 'flex items-center gap-2',
        )}
      >
        {steps.map((step, i) => {
          const active = step.id === current
          const done = step.done ?? (!vertical && i < currentIndex)
          const clickable = !!onStepClick && !active && canGoTo(step.id)
          const Icon = step.icon
          const Tag = clickable ? 'button' : 'div'

          return (
            <Fragment key={step.id}>
              <li className={cn(!vertical && 'min-w-0', !vertical && 'shrink-0 sm:shrink')}>
                <Tag
                  {...(clickable ? { type: 'button' as const, onClick: () => onStepClick(step.id) } : {})}
                  aria-current={active ? 'step' : undefined}
                  className={cn(
                    'flex items-center gap-2.5 text-left transition-colors',
                    vertical && 'w-full items-start gap-3 px-3 py-2.5',
                    vertical && (active ? 'bg-uecg-surface-tint' : clickable && 'hover:bg-uecg-surface'),
                    clickable && 'cursor-pointer group',
                    step.muted && 'opacity-60',
                  )}
                >
                  <span
                    aria-hidden
                    className={cn(
                      'flex shrink-0 items-center justify-center border text-micro font-black tabular-nums',
                      vertical ? 'mt-0.5 h-6 w-6' : 'h-8 w-8',
                      done && !active
                        ? 'border-emerald-600 bg-emerald-600 text-white'
                        : active
                          ? dark
                            ? 'border-white bg-white text-uecg-blue'
                            : 'border-uecg-blue bg-uecg-blue text-uecg-on-blue'
                          : dark
                            ? 'border-white/40 text-white/80'
                            : 'border-uecg-line-strong bg-uecg-card text-uecg-gray',
                    )}
                  >
                    {done && (vertical || !active) ? (
                      <Check className="h-4 w-4" />
                    ) : Icon && !vertical ? (
                      <Icon className="h-4 w-4" />
                    ) : (
                      i + 1
                    )}
                  </span>
                  <span className={cn('min-w-0', vertical && 'flex-1', !vertical && 'max-sm:sr-only')}>
                    {!vertical && (
                      <span
                        className={cn(
                          'block text-micro font-bold',
                          dark ? 'text-white/75' : active ? 'text-uecg-blue' : 'text-uecg-gray',
                        )}
                      >
                        {active ? `Paso ${i + 1} de ${steps.length}` : `Paso ${i + 1}`}
                      </span>
                    )}
                    <span
                      className={cn(
                        'block text-caption font-bold leading-snug',
                        dark ? 'text-white' : active || done || vertical ? 'text-uecg-text' : 'text-uecg-gray',
                        clickable && !vertical && 'group-hover:underline',
                      )}
                    >
                      {step.title}
                    </span>
                    {step.subtitle && (
                      <span
                        className={cn(
                          'text-micro',
                          dark ? 'text-white/75' : 'text-uecg-secondary',
                          vertical ? 'block' : 'hidden lg:block',
                        )}
                      >
                        {step.subtitle}
                      </span>
                    )}
                    {done && !vertical && <span className="sr-only">(listo)</span>}
                  </span>
                  {step.badge}
                </Tag>
              </li>
              {!vertical && i < steps.length - 1 && (
                <li
                  aria-hidden
                  className={cn(
                    'h-0.5 min-w-2 flex-1 transition-colors',
                    i < currentIndex ? 'bg-emerald-600' : dark ? 'bg-white/25' : 'bg-uecg-line-strong',
                  )}
                />
              )}
            </Fragment>
          )
        })}
      </ol>
      {!vertical && (
        <p aria-hidden className={cn('mt-2 text-caption font-bold sm:hidden', dark ? 'text-white' : 'text-uecg-text')}>
          Paso {currentIndex + 1} de {steps.length}: {steps[currentIndex]?.title}
        </p>
      )}
    </nav>
  )
}

export default Stepper
