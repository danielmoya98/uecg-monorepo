import type { WebsiteAdmin } from '../types/website.types'

/** Dónde se usa una foto, en palabras del panel. */
export function photoUses(id: string, { sections, spots }: Pick<WebsiteAdmin, 'sections' | 'spots'>): string[] {
  return [
    ...spots.filter((s) => sections.photos[s.id] === id).map((s) => s.label),
    ...sections.notices.items.filter((n) => n.photo === id).map((n) => `comunicado «${n.title}»`),
    ...sections.activities.items.filter((a) => a.photo === id || a.photos?.includes(id)).map((a) => `actividad «${a.title}»`),
  ]
}
