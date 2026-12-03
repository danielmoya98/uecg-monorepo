import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, act } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { SetupGuideMap } from '@/shared/api/setup-guide.service'

const drive = vi.fn()
let onDestroyed: (() => void) | undefined
vi.mock('driver.js', () => ({
  driver: (cfg: { onDestroyed?: () => void }) => {
    onDestroyed = cfg.onDestroyed
    return { drive, destroy: vi.fn() }
  },
}))

let role = 'DOCENTE'
vi.mock('@tanstack/react-router', () => ({
  useRouteContext: () => ({ user: { id: 'u1', role } }),
  useLocation: () => ({ pathname: '/dashboard' }),
}))

const get = vi.fn<() => Promise<SetupGuideMap>>()
const set = vi.fn<(key: string, state: string | null) => Promise<SetupGuideMap>>()
vi.mock('@/shared/api/setup-guide.service', async (orig) => ({
  ...(await orig<typeof import('@/shared/api/setup-guide.service')>()),
  SetupGuideService: { get: () => get(), set: (k: string, s: string | null) => set(k, s) },
}))

import { WelcomeTour } from '../components/welcome-tour'

const mount = async () => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={qc}>
      <WelcomeTour />
    </QueryClientProvider>,
  )
  // Respuesta de la cuenta + el respiro de 800 ms antes de abrirse.
  await act(async () => {
    await vi.advanceTimersByTimeAsync(1000)
  })
}

describe('Guía de bienvenida guardada en la cuenta', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    drive.mockClear()
    get.mockReset()
    set.mockReset().mockResolvedValue({ 'welcome-tour': 'COMPLETED' })
    localStorage.clear()
    role = 'DOCENTE'
  })
  afterEach(() => vi.useRealTimers())

  it('se abre sola la primera vez y al cerrarla queda guardada en la cuenta', async () => {
    get.mockResolvedValue({})
    await mount()
    expect(drive).toHaveBeenCalledTimes(1)
    act(() => onDestroyed?.())
    expect(set).toHaveBeenCalledWith('welcome-tour', 'COMPLETED')
  })

  it('en otro equipo no vuelve a abrirse si la cuenta ya la vio', async () => {
    get.mockResolvedValue({ 'welcome-tour': 'COMPLETED' })
    await mount()
    expect(drive).not.toHaveBeenCalled()
  })

  it('lo que recordaba este navegador se pasa a la cuenta sin volver a mostrarla', async () => {
    get.mockResolvedValue({})
    localStorage.setItem('uecg_welcome_tour_seen:u1', '1')
    await mount()
    expect(drive).not.toHaveBeenCalled()
    expect(set).toHaveBeenCalledWith('welcome-tour', 'COMPLETED')
    expect(localStorage.getItem('uecg_welcome_tour_seen:u1')).toBeNull()
  })

  it('sin respuesta de la cuenta no insiste', async () => {
    get.mockRejectedValue(new Error('sin red'))
    await mount()
    expect(drive).not.toHaveBeenCalled()
  })

  it('a dirección no se le abre sola (tiene la guía de preparación)', async () => {
    role = 'DIRECTOR'
    await mount()
    expect(get).not.toHaveBeenCalled()
    expect(drive).not.toHaveBeenCalled()
  })
})
