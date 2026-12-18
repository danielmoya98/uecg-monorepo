/**
 * Color por nivel educativo (IDEAS_FUTURAS §11): un solo origen para todo el panel.
 * Las clases usan los tokens `uecg-level-*` de index.css (claro y oscuro).
 * Regla: el color nunca va solo, siempre con el nombre del nivel o el código del curso.
 */
export type EducationLevel = 'INICIAL' | 'PRIMARIA' | 'SECUNDARIA'

export const LEVEL_LABELS: Record<EducationLevel, string> = {
  INICIAL: 'Inicial',
  PRIMARIA: 'Primaria',
  SECUNDARIA: 'Secundaria',
}

/** Clases completas (escritas tal cual para que Tailwind las genere). */
const STYLES: Record<EducationLevel, { solid: string; soft: string; dot: string }> = {
  INICIAL: {
    solid: 'bg-uecg-level-inicial text-white border-uecg-level-inicial',
    soft: 'bg-uecg-level-inicial-soft text-uecg-level-inicial-ink border-uecg-level-inicial/30',
    dot: 'bg-uecg-level-inicial',
  },
  PRIMARIA: {
    solid: 'bg-uecg-level-primaria text-white border-uecg-level-primaria',
    soft: 'bg-uecg-level-primaria-soft text-uecg-level-primaria-ink border-uecg-level-primaria/30',
    dot: 'bg-uecg-level-primaria',
  },
  SECUNDARIA: {
    solid: 'bg-uecg-level-secundaria text-white border-uecg-level-secundaria',
    soft: 'bg-uecg-level-secundaria-soft text-uecg-level-secundaria-ink border-uecg-level-secundaria/30',
    dot: 'bg-uecg-level-secundaria',
  },
}

const NEUTRAL = {
  solid: 'bg-uecg-gray text-white border-uecg-gray',
  soft: 'bg-uecg-surface text-uecg-gray border-uecg-line',
  dot: 'bg-uecg-gray',
}

/** Acepta «PRIMARIA», «Primaria» o un texto que empiece con el nivel («Primaria - Quinto»). */
export function toLevel(value?: string | null): EducationLevel | undefined {
  const v = (value ?? '').trim().toUpperCase()
  if (v.startsWith('INICIAL')) return 'INICIAL'
  if (v.startsWith('PRIMARIA')) return 'PRIMARIA'
  if (v.startsWith('SECUNDARIA')) return 'SECUNDARIA'
  return undefined
}

export function levelClasses(value: string | null | undefined, variant: 'solid' | 'soft' | 'dot' = 'soft'): string {
  const level = toLevel(value)
  return (level ? STYLES[level] : NEUTRAL)[variant]
}
