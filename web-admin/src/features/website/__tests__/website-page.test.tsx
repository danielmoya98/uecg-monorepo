import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, within } from '@testing-library/react'
import type { WebsiteAdmin } from '../types/website.types'

const mutate = vi.fn()
const ADMIN: WebsiteAdmin = {
  sections: {
    contact: { whatsapp: '59170000000', days: 'Lunes a viernes', hours: '8:00 a 12:00' },
    notices: { items: [{ date: '2026-11-28', tag: 'Boletines', title: 'Entrega de boletines', text: 'Texto', photo: 'reunion' }] },
    activities: { items: [] },
    achievements: { items: [{ year: '2025', text: 'Olimpiada' }] },
    testimonials: { items: [] },
    calendar: { year: 2026, dates: [] },
  },
  meta: {
    contact: { customized: false, updatedAt: null, updatedBy: null },
    notices: { customized: true, updatedAt: '2026-12-01T10:00:00.000Z', updatedBy: 'Julieta Arciénaga' },
    activities: { customized: false, updatedAt: null, updatedBy: null },
    achievements: { customized: false, updatedAt: null, updatedBy: null },
    testimonials: { customized: false, updatedAt: null, updatedBy: null },
    calendar: { customized: false, updatedAt: null, updatedBy: null },
  },
  photos: [{ id: 'reunion', label: 'Reunión con familias' }, { id: 'deportes', label: 'Deportes 1' }],
  avatars: [{ id: 'woman', label: 'Mamá' }],
  limits: { notices: 12, activities: 12, achievements: 12, testimonials: 6, calendarDates: 20 },
}

vi.mock('../hooks/use-website', () => ({
  useWebsite: () => ({ data: ADMIN, isLoading: false, isError: false }),
  useSaveWebsiteSection: () => ({ mutate, isPending: false }),
  useResetWebsiteSection: () => ({ mutate: vi.fn(), isPending: false }),
}))
vi.mock('@/shared/ui/page-header', () => ({
  PageHeader: ({ title, children }: { title: string; children?: React.ReactNode }) => (<header><h1>{title}</h1>{children}</header>),
}))

import WebsitePage from '../components/website-page'

beforeEach(() => mutate.mockReset())

describe('WebsitePage', () => {
  it('muestra los comunicados guardados con quién los publicó', () => {
    render(<WebsitePage />)
    expect(screen.getByDisplayValue('Entrega de boletines')).toBeTruthy()
    expect(screen.getByText(/por Julieta Arciénaga/)).toBeTruthy()
    // Sin cambios, no se puede publicar.
    expect((screen.getByRole('button', { name: /Publicar cambios/ }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('no publica un comunicado nuevo con campos vacíos', () => {
    render(<WebsitePage />)
    fireEvent.click(screen.getByRole('button', { name: /Agregar comunicado/ }))
    fireEvent.click(screen.getByRole('button', { name: /Publicar cambios/ }))
    expect(mutate).not.toHaveBeenCalled()
    expect(screen.getByRole('alert').textContent).toContain('Completa «Título» en el elemento 2.')
  })

  it('publica un logro editado', () => {
    render(<WebsitePage />)
    fireEvent.mouseDown(screen.getByRole('tab', { name: /Logros/ }))
    fireEvent.click(screen.getByRole('tab', { name: /Logros/ }))
    const field = screen.getByDisplayValue('Olimpiada')
    fireEvent.change(field, { target: { value: 'Olimpiada científica, etapa distrital' } })
    fireEvent.click(screen.getByRole('button', { name: /Publicar cambios/ }))
    expect(mutate).toHaveBeenCalledWith({ items: [{ year: '2025', text: 'Olimpiada científica, etapa distrital' }] })
  })

  it('el WhatsApp con «+» no se publica', () => {
    render(<WebsitePage />)
    fireEvent.mouseDown(screen.getByRole('tab', { name: /Contacto/ }))
    fireEvent.click(screen.getByRole('tab', { name: /Contacto/ }))
    const input = screen.getByLabelText('WhatsApp de Dirección')
    fireEvent.change(input, { target: { value: '+591 70000000' } })
    fireEvent.click(screen.getByRole('button', { name: /Publicar cambios/ }))
    expect(mutate).not.toHaveBeenCalled()
    expect(within(screen.getByRole('alert')).getByText(/solo con dígitos/)).toBeTruthy()
  })
})
