import { describe, it, expect } from 'vitest'
import { pendingItems } from '../lib/secretary-pending'
import type { SecretaryStats } from '../types/dashboard.types'

const stats = (pending: Partial<SecretaryStats['pending']>): SecretaryStats => ({
  academicYear: { id: 'y', year: 2027, status: 'PLANNING' },
  enrollments: { inscribed: 0, inReview: 0, observed: 0, withdrawn: 0, rejected: 0, newThisWeek: 0 },
  pending: { dataUpdates: 0, oldestDataUpdateAt: null, withoutRude: 0, withoutGuardian: 0, observed: 0, ...pending },
  seats: { capacity: 0, enrolled: 0, free: 0, fullClassrooms: 0, classrooms: [] },
  recent: [],
})

describe('pendingItems (panel de secretaría)', () => {
  it('solo muestra lo que tiene algo por atender', () => {
    const items = pendingItems(stats({ dataUpdates: 2, withoutRude: 0, observed: 1 }), () => true)
    expect(items.map((i) => i.key)).toEqual(['updates', 'observed'])
  })

  it('sin el permiso de la pantalla el pendiente se muestra sin enlace', () => {
    const onlyStudents = (a: string, s: string) => a === 'read:all' && s === 'Student'
    const items = pendingItems(stats({ dataUpdates: 1, withoutRude: 4 }), onlyStudents)
    expect(items.find((i) => i.key === 'updates')?.allowed).toBe(true)
    expect(items.find((i) => i.key === 'rude')?.allowed).toBe(false)
  })

  it('indica cuántos días espera la solicitud más antigua', () => {
    const threeDaysAgo = new Date(Date.now() - 3 * 86_400_000 - 1000).toISOString()
    const [item] = pendingItems(stats({ dataUpdates: 1, oldestDataUpdateAt: threeDaysAgo }), () => true)
    expect(item.hint).toBe('La más antigua espera hace 3 días')
  })
})
