import type { ReactNode } from 'react'

export type PaletteItemKind = 'student' | 'classroom' | 'module' | 'action' | 'recent'

/** Acción secundaria de un resultado (p. ej. «Carnet» de un estudiante). */
export interface PaletteSubAction {
  label: string
  href: string
}

export interface PaletteItem {
  /** Único en toda la lista (se usa como id del DOM para aria-activedescendant). */
  key: string
  kind: PaletteItemKind
  label: string
  sub?: string
  icon: ReactNode
  /** Navegación (abre en otra pestaña con Ctrl/⌘+Enter). */
  href?: string
  /** Acción sin navegación (p. ej. cambiar el tema). */
  run?: () => void
  /** Se resalta el texto buscado en la etiqueta. */
  highlight?: boolean
  badge?: string
  subActions?: PaletteSubAction[]
  /** Solo aparece al escribir (no en la lista inicial). */
  searchOnly?: boolean
  /** Para guardar en recientes. */
  recent?: { id: string; kind: Exclude<PaletteItemKind, 'recent' | 'action'> }
}

export interface PaletteGroup {
  id: string
  title: string
  items: PaletteItem[]
  loading?: boolean
}
