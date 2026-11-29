import { describe, it, expect, vi, beforeEach } from 'vitest'

const get = vi.fn()
vi.mock('@/shared/api/client', () => ({ api: { get: (...a: unknown[]) => get(...a), patch: vi.fn(), post: vi.fn() } }))

import { DeparturesService } from '../departures.service'

describe('DeparturesService · contrato con la API', () => {
  beforeEach(() => get.mockReset())

  it('historial: lista en `data` y total en `meta` (antes quedaba siempre vacío)', async () => {
    get.mockResolvedValue({
      data: {
        success: true,
        data: [{ id: 'd1', studentName: 'Wendy Mamani', departureType: 'TUTOR_PICKUP' }],
        meta: { total: 31, page: 1, totalPages: 2 },
      },
    })
    const res = await DeparturesService.getHistory({ date: '2026-11-27', page: 1, limit: 30 })
    expect(res.items).toHaveLength(1)
    expect(res.items[0].studentName).toBe('Wendy Mamani')
    expect(res.total).toBe(31)
    expect(res.totalPages).toBe(2)
  })

  it('pases del día: desenvuelve `data`', async () => {
    get.mockResolvedValue({ data: { success: true, data: { date: '2026-11-27', counts: { ACTIVE: 1 }, items: [] } } })
    const res = await DeparturesService.getDayPasses('2026-11-27')
    expect(res.counts.ACTIVE).toBe(1)
    expect(get).toHaveBeenCalledWith('/departures/passes', { params: { date: '2026-11-27' } })
  })

  it('controles de pasillo: el filtro «sin pase» viaja como texto', async () => {
    get.mockResolvedValue({ data: { success: true, data: [], meta: { total: 0, page: 1, totalPages: 0 } } })
    await DeparturesService.getHallwayChecks({ date: '2026-11-27', withoutPass: true })
    expect(get).toHaveBeenCalledWith('/departures/hallway-checks', {
      params: { date: '2026-11-27', withoutPass: 'true' },
    })
  })
})
