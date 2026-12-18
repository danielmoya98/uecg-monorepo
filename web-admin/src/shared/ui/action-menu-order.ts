import type { ActionMenuItem } from './action-menu'

/**
 * Ordena un menú de fila según la regla de menús ⋮: las acciones destructivas
 * (`tone: 'danger'`) van al final y la primera lleva una línea divisoria antes.
 * El resto conserva el orden en que llegó.
 */
export function orderMenuItems(items: ActionMenuItem[]): ActionMenuItem[] {
  const safe = items.filter((i) => i.tone !== 'danger')
  const danger = items.filter((i) => i.tone === 'danger')
  if (danger.length === 0 || safe.length === 0) return items
  return [...safe, ...danger.map((d, i) => (i === 0 ? { ...d, separatorBefore: true } : d))]
}
