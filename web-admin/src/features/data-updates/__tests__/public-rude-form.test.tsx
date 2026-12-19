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
import { snapshotToForm } from '../lib/rude-update-form'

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

/** «Siguiente» valida el paso antes de avanzar: se espera a que cambie el paso actual. */
const currentStep = () => document.querySelector('[aria-current="step"]')?.textContent

const goToLastStep = async () => {
  for (const title of ['Domicilio', 'Tutores', 'Enviar']) {
    fireEvent.click(screen.getByRole('button', { name: /siguiente/i }))
    await waitFor(() => expect(currentStep()).toContain(title))
  }
}

beforeEach(() => {
  sessionStorage.clear()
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
    await goToLastStep()
    fireEvent.click(screen.getByRole('button', { name: /enviar formulario a revisión/i }))
    await waitFor(() => expect(toast.info).toHaveBeenCalledWith(expect.stringMatching(/no modificaste/i)))
    expect(submitUpdate).not.toHaveBeenCalled()
  })

  it('con un cambio envía solo ese campo (sin tutores si no cambiaron)', async () => {
    setup()
    fireEvent.change(await screen.findByDisplayValue('JUAN'), { target: { value: 'JUAN CARLOS' } })
    await goToLastStep()
    fireEvent.click(screen.getByRole('button', { name: /enviar formulario a revisión/i }))
    await waitFor(() => expect(submitUpdate).toHaveBeenCalledTimes(1))
    const [token, data] = submitUpdate.mock.calls[0]
    expect(token).toBe('tk-1')
    expect(data).toEqual({ names: 'JUAN CARLOS' })
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Se enviaron 1 cambio a revisión.'))
  })

  it('un dato mal escrito no deja avanzar y se marca en el campo', async () => {
    setup()
    fireEvent.change(await screen.findByDisplayValue('JUAN'), { target: { value: 'JUAN 2' } })
    fireEvent.click(screen.getByRole('button', { name: /siguiente/i }))
    expect(await screen.findByText('Solo letras y espacios')).toBeInTheDocument()
    expect(currentStep()).toContain('Estudiante')
  })

  it('al recargar ofrece continuar el borrador y envía solo ese cambio', async () => {
    sessionStorage.setItem(
      'uecg_draft:rude-update:tk-1',
      JSON.stringify({ savedAt: Date.now(), step: 4, values: { ...snapshotToForm(current.formData), names: 'JUAN CARLOS' } }),
    )
    setup()
    fireEvent.click(await screen.findByRole('button', { name: /continuar donde quedé/i }))
    expect(currentStep()).toContain('Enviar')
    fireEvent.click(screen.getByRole('button', { name: /enviar formulario a revisión/i }))
    await waitFor(() => expect(submitUpdate).toHaveBeenCalledWith('tk-1', { names: 'JUAN CARLOS' }))
    await waitFor(() => expect(sessionStorage.getItem('uecg_draft:rude-update:tk-1')).toBeNull())
  })
})
