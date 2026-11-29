import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createElement, type ReactNode } from 'react'

vi.mock('@tanstack/react-router', async (orig) => ({
  ...(await orig<typeof import('@tanstack/react-router')>()),
  useParams: () => ({ token: 'tk-1' }),
}))
// Sin animaciones: AnimatePresence «wait» espera transiciones que jsdom no ejecuta.
vi.mock('framer-motion', () => {
  const ANIM = new Set(['initial', 'animate', 'exit', 'transition', 'layout'])
  const strip = (p: Record<string, unknown>) => Object.fromEntries(Object.entries(p).filter(([k]) => !ANIM.has(k)))
  const motion = new Proxy({}, { get: (_t, tag: string) => (p: Record<string, unknown>) => createElement(tag, strip(p)) })
  return { motion, m: motion, AnimatePresence: ({ children }: { children: ReactNode }) => children }
})
const verifyToken = vi.fn()
const submitUpdate = vi.fn()
vi.mock('../api/public-updates.service', () => ({
  PublicUpdatesService: { verifyToken: (...a: unknown[]) => verifyToken(...a), submitUpdate: (...a: unknown[]) => submitUpdate(...a) },
}))
const { toast } = vi.hoisted(() => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }))
vi.mock('sonner', () => ({ toast }))

import { PublicRudeFormPage } from '../components/public-rude-form-page'

const current = {
  student: { names: 'JUAN', lastNamePaterno: 'PEREZ' },
  formData: {
    names: 'JUAN',
    lastNamePaterno: 'PEREZ',
    street: 'AV. BOLIVAR',
    guardians: [{ relationship: 'PADRE', names: 'PEDRO', ci: '123' }],
  },
}

function setup() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={qc}>
      <PublicRudeFormPage />
    </QueryClientProvider>,
  )
}

const goToLastStep = () => {
  for (let i = 0; i < 3; i++) fireEvent.click(screen.getByRole('button', { name: /siguiente/i }))
}

beforeEach(() => {
  verifyToken.mockReset().mockResolvedValue(current)
  submitUpdate.mockReset().mockResolvedValue({ changesCount: 1 })
  Object.values(toast).forEach((f) => f.mockReset())
})

describe('PublicRudeFormPage', () => {
  it('carga los datos actuales del expediente (no campos vacíos)', async () => {
    setup()
    expect(await screen.findByDisplayValue('JUAN')).toBeInTheDocument()
    expect(verifyToken).toHaveBeenCalledWith('tk-1')
  })

  it('sin cambios no envía nada y lo explica', async () => {
    setup()
    await screen.findByDisplayValue('JUAN')
    goToLastStep()
    fireEvent.click(screen.getByRole('button', { name: /enviar formulario a revisión/i }))
    expect(submitUpdate).not.toHaveBeenCalled()
    expect(toast.info).toHaveBeenCalledWith(expect.stringMatching(/no modificaste/i))
  })

  it('con un cambio envía el formulario sin filas de tutor vacías', async () => {
    setup()
    fireEvent.change(await screen.findByDisplayValue('JUAN'), { target: { value: 'JUAN CARLOS' } })
    goToLastStep()
    fireEvent.click(screen.getByRole('button', { name: /enviar formulario a revisión/i }))
    await waitFor(() => expect(submitUpdate).toHaveBeenCalledTimes(1))
    const [token, data] = submitUpdate.mock.calls[0]
    expect(token).toBe('tk-1')
    expect(data).toMatchObject({ names: 'JUAN CARLOS', street: 'AV. BOLIVAR' })
    expect(data.guardians).toHaveLength(1)
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Se enviaron 1 cambio a revisión.'))
  })
})
