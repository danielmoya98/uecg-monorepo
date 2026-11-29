import { createFileRoute } from '@tanstack/react-router'

/** Enlaces profundos (buscador Ctrl+K): ?q=…&enrollment=…&open=kardex|carnet|annual y ?classroom=… */
export interface StudentsSearch {
  q?: string
  enrollment?: string
  open?: 'kardex' | 'carnet' | 'annual'
  classroom?: string
}

const asText = (v: unknown) => (typeof v === 'string' && v.trim() ? v : typeof v === 'number' ? String(v) : undefined)

export const Route = createFileRoute('/_authenticated/students/')({
  validateSearch: (s: Record<string, unknown>): StudentsSearch => ({
    q: asText(s.q),
    enrollment: asText(s.enrollment),
    open: s.open === 'kardex' || s.open === 'carnet' || s.open === 'annual' ? s.open : undefined,
    classroom: asText(s.classroom),
  }),
  gcTime: 0,
})
