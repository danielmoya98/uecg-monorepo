import { beforeEach, describe, expect, it, vi } from 'vitest'

const { toast } = vi.hoisted(() => ({ toast: { loading: vi.fn(), success: vi.fn(), error: vi.fn(), dismiss: vi.fn() } }))
vi.mock('sonner', () => ({ toast }))

import { MAX_FINISHED, exportPdf, resetDownloads, useDownloads } from '../downloads'
import { usePdfPreview } from '../pdf-preview'
import { useAuthStore } from '@/features/auth/store/auth.store'

const pdf = (name = 'a.pdf') => ({ blob: new Blob(['%PDF'], { type: 'application/pdf' }), fileName: name })
const base = { title: 'Planilla', errorMessage: 'No se pudo.' }
const jobs = () => useDownloads.getState().jobs

beforeEach(() => {
  resetDownloads()
  Object.values(toast).forEach((f) => f.mockReset())
  window.history.replaceState(null, '', '/attendance')
})

describe('exportPdf', () => {
  it('mide el avance, abre el visor y deja el archivo en la lista', async () => {
    const seen: Array<number | undefined> = []
    const ok = await exportPdf({
      ...base,
      run: async (report) => {
        report(1, 4)
        seen.push(jobs()[0].percent)
        return pdf()
      },
    })
    expect(ok).toBe(true)
    expect(seen).toEqual([25])
    expect(jobs()).toMatchObject([{ status: 'ready', fileName: 'a.pdf' }])
    expect(usePdfPreview.getState().file?.fileName).toBe('a.pdf')
    expect(useDownloads.getState().unseen).toBe(0)
  })

  it('si el usuario ya cambió de pantalla, avisa sin abrir el visor', async () => {
    await exportPdf({
      ...base,
      run: async () => {
        window.history.replaceState(null, '', '/grades')
        return pdf()
      },
    })
    expect(usePdfPreview.getState().file).toBeNull()
    expect(useDownloads.getState().unseen).toBe(1)
    toast.success.mock.calls[0][1].action.onClick()
    expect(usePdfPreview.getState().file?.fileName).toBe('a.pdf')
  })

  it('no reemplaza el documento que el usuario está leyendo', async () => {
    usePdfPreview.getState().open(pdf().blob, 'leyendo.pdf')
    await exportPdf({ ...base, run: async () => pdf('nuevo.pdf') })
    expect(usePdfPreview.getState().file?.fileName).toBe('leyendo.pdf')
  })

  it('si falla explica por qué y Reintentar usa el mismo renglón', async () => {
    const run = vi.fn().mockRejectedValueOnce(new Error('x')).mockResolvedValueOnce(pdf())
    expect(await exportPdf({ ...base, run })).toBe(false)
    expect(jobs()).toMatchObject([{ status: 'error', message: 'No se pudo.' }])
    jobs()[0].retry!()
    await vi.waitFor(() => expect(jobs()[0].status).toBe('ready'))
    expect(jobs()).toHaveLength(1)
    expect(jobs()[0].message).toBeUndefined()
  })

  it('no ofrece reintentar lo que la API rechazó por los datos pedidos', async () => {
    const error = Object.assign(new Error('x'), { response: { status: 400, data: { message: 'Solo hay fines de semana.' } } })
    await exportPdf({ ...base, run: () => Promise.reject(error) })
    expect(jobs()[0]).toMatchObject({ status: 'error', message: 'Solo hay fines de semana.' })
    expect(jobs()[0].retry).toBeUndefined()
  })

  it('al cerrar sesión se vacía y lo que seguía en marcha no aparece a la siguiente persona', async () => {
    useAuthStore.setState({ user: { id: 'u1' } as never })
    await exportPdf({ ...base, run: async () => pdf() })
    let finish!: (v: ReturnType<typeof pdf>) => void
    const pending = exportPdf({ ...base, run: () => new Promise((r) => { finish = r }) })
    useAuthStore.getState().clearUser()
    expect(jobs()).toEqual([])
    expect(usePdfPreview.getState().file).toBeNull()
    finish(pdf())
    expect(await pending).toBe(false)
    expect(jobs()).toEqual([])
    expect(usePdfPreview.getState().file).toBeNull()
  })

  it('conserva solo los últimos terminados', async () => {
    for (let i = 0; i < MAX_FINISHED + 3; i++) await exportPdf({ ...base, run: async () => pdf(`${i}.pdf`) })
    expect(jobs()).toHaveLength(MAX_FINISHED)
    expect(jobs()[0].fileName).toBe(`${MAX_FINISHED + 2}.pdf`)
  })
})
