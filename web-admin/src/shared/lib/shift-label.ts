const SHIFT_LABELS: Record<string, string> = {
  MANANA: 'Mañana',
  TARDE: 'Tarde',
  NOCHE: 'Noche',
}

/**
 * Nombre legible del turno. La base guarda MANANA (sin ñ); en pantalla y en
 * los documentos debe leerse "Mañana".
 */
export function shiftLabel(shift?: string | null): string {
  if (!shift) return ''
  return SHIFT_LABELS[shift] ?? shift
}
