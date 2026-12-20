import logoSvg from '@/assets/logo.svg'
import { cn } from '@/shared/utils/cn'

/**
 * Escudo del colegio en el color del texto que lo rodea. El archivo original es negro:
 * se usa como máscara para no duplicar sus trazos ni necesitar una copia por tema.
 */
export function SchoolCrest({ className }: { className?: string }) {
  const mask = `url("${logoSvg}") center / contain no-repeat`
  return (
    <span
      role="img"
      aria-label="Escudo del colegio"
      className={cn('block shrink-0 aspect-[1200/864] bg-current', className)}
      style={{ mask, WebkitMask: mask }}
    />
  )
}
