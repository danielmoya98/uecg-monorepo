import { beforeEach, describe, expect, it, vi } from 'vitest'

const setMock = vi.fn().mockResolvedValue({})
vi.mock('@/shared/api/setup-guide.service', () => ({
  WELCOME_TOUR_KEY: 'welcome-tour',
  SetupGuideService: { get: vi.fn(), set: (...args: unknown[]) => setMock(...args) },
}))

import { useTourStore } from '../store/use-tour-store'

const YEAR = '49899caf-cc3f-496a-88cf-4e51443ad34e'

describe('Guía de preparación guardada en la cuenta', () => {
  beforeEach(() => {
    setMock.mockClear()
    localStorage.clear()
    useTourStore.setState({ completedYears: {}, dismissedYears: {}, syncedUserId: null, isActive: false, pausedAtStep: null })
  })

  it('carga lo guardado en la cuenta y marca la sincronización', () => {
    useTourStore.getState().hydrate('u1', { [YEAR]: 'DISMISSED', 'initial-setup': 'COMPLETED' })
    const s = useTourStore.getState()
    expect(s.syncedUserId).toBe('u1')
    expect(s.dismissedYears).toEqual({ [YEAR]: true })
    expect(s.completedYears).toEqual({ 'initial-setup': true })
    expect(setMock).not.toHaveBeenCalled()
  })

  it('migra una sola vez lo que recordaba el navegador si la cuenta no tiene nada', () => {
    localStorage.setItem('uecg_director_tour_storage', JSON.stringify({ state: { completedYears: {}, dismissedYears: { [YEAR]: true } } }))
    useTourStore.getState().hydrate('u1', {})
    expect(useTourStore.getState().dismissedYears).toEqual({ [YEAR]: true })
    expect(setMock).toHaveBeenCalledWith(YEAR, 'DISMISSED')
    expect(localStorage.getItem('uecg_director_tour_storage')).toBeNull()
  })

  it('omitir, terminar y reabrir se guardan en la cuenta', () => {
    const store = useTourStore.getState()
    store.dismissTourForYear(YEAR)
    expect(setMock).toHaveBeenLastCalledWith(YEAR, 'DISMISSED')
    store.completeTourForYear(YEAR)
    expect(setMock).toHaveBeenLastCalledWith(YEAR, 'COMPLETED')
    expect(useTourStore.getState().dismissedYears[YEAR]).toBeUndefined()
    store.resetTourForYear(YEAR)
    expect(setMock).toHaveBeenLastCalledWith(YEAR, null)
    expect(useTourStore.getState().isActive).toBe(true)
  })

  it('otra cuenta en el mismo navegador no hereda la guía abierta', () => {
    useTourStore.getState().hydrate('u1', {})
    useTourStore.getState().startTour(3)
    useTourStore.getState().hydrate('u2', {})
    expect(useTourStore.getState().isActive).toBe(false)
    expect(useTourStore.getState().syncedUserId).toBe('u2')
  })
})
