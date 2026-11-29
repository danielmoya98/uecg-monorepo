import { clsx, type ClassValue } from 'clsx'
import { extendTailwindMerge } from 'tailwind-merge'

// Tamaños propios de la escala tipográfica (index.css → --text-micro / --text-caption).
// Sin registrarlos, tailwind-merge los tomaría como color y `cn('text-micro', 'text-uecg-gray')`
// descartaría uno de los dos.
const twMerge = extendTailwindMerge({
  extend: { theme: { text: ['micro', 'caption'] } },
})

/** Une clases condicionales y resuelve conflictos de Tailwind (la última gana). */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
