import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { api } from '@/shared/api/client'
import { WhatsappDialog } from '../components/whatsapp-dialog'
import { WhatsappTemplatesPanel } from '../components/whatsapp-templates-panel'
import type { WhatsappDrafts, WhatsappTarget } from '../types/whatsapp-messages.types'

vi.mock('@/shared/api/client', () => ({ api: { get: vi.fn(), patch: vi.fn() } }))

const show = (ui: ReactNode) =>
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{ui}</QueryClientProvider>)

const drafts: WhatsappDrafts = {
  guardians: [
    { id: 'g1', fullName: 'Luis Choque', relationship: 'PADRE', phone: null, whatsapp: null, hasApp: false },
    { id: 'g2', fullName: 'Rosa Choque', relationship: 'MADRE', phone: '76543210', whatsapp: '59176543210', hasApp: false },
  ],
  messages: [
    { kind: 'CITATION', label: 'Citación', text: 'Hola, {tutor}: citación & acta.', missing: null },
    { kind: 'GRADES', label: 'Notas bajas', text: null, missing: 'No tiene notas publicadas menores a 51.' },
    { kind: 'FREE', label: 'Mensaje libre', text: 'Hola, {tutor}. ', missing: null },
  ],
}
const target: WhatsappTarget = { studentId: 's1', studentName: 'Mamani Ana' }
const box = () => screen.findByLabelText<HTMLTextAreaElement>('Texto del mensaje')

describe('Escribir por WhatsApp', () => {
  const open = vi.fn()
  beforeEach(() => {
    vi.clearAllMocks()
    vi.stubGlobal('open', open)
    vi.mocked(api.get).mockResolvedValue({ data: drafts })
  })

  it('empieza con el tutor que tiene celular y abre WhatsApp con el texto', async () => {
    show(<WhatsappDialog target={{ ...target, kind: 'CITATION', citationId: 'c1' }} onClose={vi.fn()} />)
    expect((await box()).value).toBe('Hola, Rosa Choque: citación & acta.')
    expect(api.get).toHaveBeenCalledWith('/whatsapp-messages/students/s1', { params: { citationId: 'c1', meetingId: undefined } })
    fireEvent.click(screen.getByRole('button', { name: 'Abrir WhatsApp' }))
    expect(open).toHaveBeenCalledWith(
      `https://wa.me/59176543210?text=${encodeURIComponent('Hola, Rosa Choque: citación & acta.')}`,
      '_blank',
      'noopener',
    )
  })

  it('al cambiar de tutor conserva lo corregido y no abre WhatsApp sin celular', async () => {
    show(<WhatsappDialog target={target} onClose={vi.fn()} />)
    fireEvent.change(await box(), { target: { value: 'Rosa Choque, pase mañana.' } })
    fireEvent.click(screen.getByRole('radio', { name: /Luis Choque/ }))
    expect((await box()).value).toBe('Luis Choque, pase mañana.')
    expect(screen.getByRole('button', { name: 'Abrir WhatsApp' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Copiar' })).toBeEnabled()
  })

  it('no ofrece el mensaje sin datos y explica por qué', async () => {
    show(<WhatsappDialog target={target} onClose={vi.fn()} />)
    await box()
    expect(screen.queryByRole('radio', { name: 'Notas bajas' })).not.toBeInTheDocument()
    expect(screen.getByText(/No tiene notas publicadas/)).toBeInTheDocument()
  })
})

describe('Textos de WhatsApp', () => {
  it('muestra el ejemplo y guarda el texto propio', async () => {
    vi.mocked(api.get).mockResolvedValue({
      data: [{ kind: 'FREE', label: 'Mensaje libre', variables: ['tutor', 'curso'], body: 'Hola, {tutor}.', original: 'Hola, {tutor}.' }],
    })
    vi.mocked(api.patch).mockResolvedValue({ data: {} })
    show(<WhatsappTemplatesPanel />)
    expect(await screen.findByText('Hola, Rosa Choque.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Guardar mensaje' })).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: '{curso}' }))
    fireEvent.click(screen.getByRole('button', { name: 'Guardar mensaje' }))
    await waitFor(() => expect(api.patch).toHaveBeenCalledWith('/whatsapp-messages/templates/FREE', { body: 'Hola, {tutor}. {curso}' }))
  })
})
