import { fileDay } from '@/shared/lib/batch'
import type { ParentCitation } from '../types/discipline.types'

export const CITATION_BATCH_MAX = 100

/** Citaciones elegidas en un PDF: dos por hoja A4, con espacio para la firma del tutor. */
export async function exportCitations(citations: ParentCitation[]) {
  // Por hora de la cita: es el orden en que se atiende.
  const items = [...citations].sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate))
  const { pdf } = await import('@react-pdf/renderer')
  const { CitationsDocument } = await import('../components/citations-document')
  const blob = await pdf(<CitationsDocument items={items} />).toBlob()
  return { blob, fileName: `Citaciones_${items.length}_${fileDay()}.pdf` }
}
