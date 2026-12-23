import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, within } from '@testing-library/react'
import type { WebsiteAdmin } from '../types/website.types'

const mutate = vi.fn()
const upload = vi.fn()
const remove = vi.fn()
const ADMIN: WebsiteAdmin = {
  sections: {
    contact: { whatsapp: '59170000000', days: 'Lunes a viernes', hours: '8:00 a 12:00' },
    history: { items: [{ year: '2022', title: 'Abrimos', text: 'Primer día' }] },
    notices: { items: [{ date: '2026-11-28', tag: 'Boletines', title: 'Entrega de boletines', text: 'Texto', photo: 'reunion' }] },
    activities: { items: [] },
    achievements: { items: [{ year: '2025', text: 'Olimpiada' }] },
    testimonials: { items: [] },
    calendar: { year: 2026, dates: [] },
    admissions: { year: 2027, opens: null, closes: null, requirements: [{ title: 'Viene de otro colegio', text: 'Libreta' }], steps: [] },
    photos: { aerea: 'p1' },
  },
  meta: {
    contact: { customized: false, updatedAt: null, updatedBy: null },
    history: { customized: false, updatedAt: null, updatedBy: null },
    notices: { customized: true, updatedAt: '2026-12-01T10:00:00.000Z', updatedBy: 'Julieta Arciénaga' },
    activities: { customized: false, updatedAt: null, updatedBy: null },
    achievements: { customized: false, updatedAt: null, updatedBy: null },
    testimonials: { customized: false, updatedAt: null, updatedBy: null },
    calendar: { customized: false, updatedAt: null, updatedBy: null },
    admissions: { customized: false, updatedAt: null, updatedBy: null },
    photos: { customized: false, updatedAt: null, updatedBy: null },
  },
  photos: [{ id: 'reunion', label: 'Reunión con familias' }, { id: 'deportes', label: 'Deportes 1' }],
  uploadedPhotos: [{ id: 'p1', label: 'Fachada', width: 1600, height: 900 }, { id: 'p2', label: 'Patio', width: 1600, height: 900 }],
  spots: [{ id: 'aerea', label: 'Foto ancha del colegio' }],
  avatars: [{ id: 'woman', label: 'Mamá' }],
  limits: { history: 12, notices: 12, activities: 12, achievements: 12, testimonials: 6, calendarDates: 20, admissionRequirements: 6, admissionSteps: 6, activityPhotos: 8, uploadedPhotos: 60 },
}

vi.mock('../hooks/use-website', () => ({
  useWebsite: () => ({ data: ADMIN, isLoading: false, isError: false }),
  useSaveWebsiteSection: () => ({ mutate, isPending: false }),
  useUploadWebsitePhoto: () => ({ mutate: upload, isPending: false }),
  useDeleteWebsitePhoto: () => ({ mutate: remove, isPending: false }),
  useResetWebsiteSection: () => ({ mutate: vi.fn(), isPending: false }),
}))
vi.mock('@/shared/ui/page-header', () => ({
  PageHeader: ({ title, children }: { title: string; children?: React.ReactNode }) => (<header><h1>{title}</h1>{children}</header>),
}))

import WebsitePage from '../components/website-page'
import { ConfirmDialogHost } from '@/shared/ui'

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

  it('historia: agrega un hito y exige el año', () => {
    render(<WebsitePage />)
    fireEvent.mouseDown(screen.getByRole('tab', { name: /Historia/ }))
    fireEvent.click(screen.getByRole('button', { name: /Agregar hito/ }))
    fireEvent.change(screen.getAllByLabelText(/Título/)[1], { target: { value: 'Nueva cancha' } })
    fireEvent.change(screen.getAllByLabelText(/Qué pasó/)[1], { target: { value: 'Se inaugura' } })
    fireEvent.click(screen.getByRole('button', { name: /Publicar cambios/ }))
    expect(mutate).not.toHaveBeenCalled()
    expect(screen.getByRole('alert').textContent).toContain('Completa «Año» en el elemento 2.')
    fireEvent.change(screen.getAllByLabelText(/Año/)[1], { target: { value: '2024' } })
    fireEvent.click(screen.getByRole('button', { name: /Publicar cambios/ }))
    expect(mutate).toHaveBeenCalledWith({ items: [{ year: '2022', title: 'Abrimos', text: 'Primer día' }, { year: '2024', title: 'Nueva cancha', text: 'Se inaugura' }] })
  })

  it('inscripciones: guarda las fechas y rechaza un cierre anterior al inicio', () => {
    render(<WebsitePage />)
    fireEvent.mouseDown(screen.getByRole('tab', { name: /Inscripciones/ }))
    fireEvent.change(screen.getByLabelText('Empiezan (opcional)'), { target: { value: '2027-01-11' } })
    fireEvent.change(screen.getByLabelText('Terminan (opcional)'), { target: { value: '2027-01-04' } })
    fireEvent.click(screen.getByRole('button', { name: /Publicar cambios/ }))
    expect(mutate).not.toHaveBeenCalled()
    expect(screen.getByRole('alert').textContent).toContain('cerrar antes de empezar')
    fireEvent.change(screen.getByLabelText('Terminan (opcional)'), { target: { value: '2027-01-29' } })
    fireEvent.click(screen.getByRole('button', { name: /Publicar cambios/ }))
    expect(mutate).toHaveBeenCalledWith(expect.objectContaining({ opens: '2027-01-11', closes: '2027-01-29', steps: [] }))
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

describe('Fotos del sitio web', () => {
  const open = () => {
    render(<><WebsitePage /><ConfirmDialogHost /></>)
    fireEvent.mouseDown(screen.getByRole('tab', { name: /Fotos/ }))
    fireEvent.click(screen.getByRole('tab', { name: /Fotos/ }))
  }
  const submit = () => screen.getByRole('button', { name: 'Subir foto' }) as HTMLButtonElement

  it('no sube una foto sin confirmar que no muestra rostros', () => {
    open()
    const file = new File(['x'], 'fachada.jpg', { type: 'image/jpeg' })
    fireEvent.change(screen.getByLabelText('Elegir foto'), { target: { files: [file] } })
    fireEvent.change(screen.getByLabelText('Qué se ve en la foto'), { target: { value: ' Fachada nueva ' } })
    expect(submit().disabled).toBe(true)
    fireEvent.click(screen.getByRole('checkbox'))
    fireEvent.click(submit())
    expect(upload.mock.calls[0][0]).toEqual({ file, label: 'Fachada nueva' })
  })

  it('rechaza una foto de más de 5 MB antes de enviarla', () => {
    open()
    const file = new File(['x'], 'grande.jpg', { type: 'image/jpeg' })
    Object.defineProperty(file, 'size', { value: 6 * 1024 * 1024 })
    fireEvent.change(screen.getByLabelText('Elegir foto'), { target: { files: [file] } })
    expect(screen.getByRole('alert').textContent).toContain('más de 5 MB')
    expect(submit().disabled).toBe(true)
  })

  it('al eliminar avisa dónde se usa', async () => {
    open()
    expect(screen.getByText('En uso: Foto ancha del colegio')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar foto Fachada' }))
    const dialog = await screen.findByRole('alertdialog').catch(() => screen.getByRole('dialog'))
    expect(dialog.textContent).toContain('Se quita de: Foto ancha del colegio.')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Eliminar foto' }))
    await vi.waitFor(() => expect(remove).toHaveBeenCalledWith('p1'))
  })
})
