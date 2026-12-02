import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, act, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'

const save = vi.fn()
vi.mock('../api/website.service', () => ({ WebsiteService: { save: (...a: unknown[]) => save(...a) } }))
const { toast } = vi.hoisted(() => ({ toast: { success: vi.fn(), error: vi.fn() } }))
vi.mock('sonner', () => ({ toast }))

import { useSaveWebsiteSection } from '../hooks/use-website'
import { missingFields } from '../lib/missing-fields'
import type { FieldDef } from '../components/list-editor'
import { MASTER_SIDEBAR_LINKS } from '@/shared/constants/navigation'
import { PERMISSIONS_DICT } from '@/features/rbac/utils/permissions-dictionary'

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { mutations: { retry: false } } })}>{children}</QueryClientProvider>
)

beforeEach(() => {
  save.mockReset()
  toast.success.mockReset()
  toast.error.mockReset()
})

describe('missingFields', () => {
  type Row = { title: string; photo: string | null }
  const fields: FieldDef<Row>[] = [
    { name: 'title', label: 'Título', kind: 'text' },
    { name: 'photo', label: 'Foto', kind: 'photo', optional: true },
  ]

  it('señala el primer campo obligatorio vacío y su elemento', () => {
    expect(missingFields([{ title: 'Ok', photo: null }, { title: '  ', photo: null }], fields)).toBe('Completa «Título» en el elemento 2.')
  })

  it('acepta campos opcionales vacíos', () => {
    expect(missingFields([{ title: 'Ok', photo: null }], fields)).toBeNull()
  })
})

describe('useSaveWebsiteSection', () => {
  it('publica la sección y avisa', async () => {
    save.mockResolvedValue(undefined)
    const { result } = renderHook(() => useSaveWebsiteSection('contact'), { wrapper })
    act(() => result.current.mutate({ whatsapp: '59171234567', days: 'Lunes a viernes', hours: '8:00 a 12:00' }))
    await waitFor(() => expect(toast.success).toHaveBeenCalled())
    expect(save).toHaveBeenCalledWith('contact', { whatsapp: '59171234567', days: 'Lunes a viernes', hours: '8:00 a 12:00' })
  })

  it('muestra el mensaje de validación de la API', async () => {
    save.mockRejectedValue({ response: { data: { message: 'Elige una foto del catálogo del sitio web.' } } })
    const { result } = renderHook(() => useSaveWebsiteSection('activities'), { wrapper })
    act(() => result.current.mutate({ items: [] }))
    await waitFor(() => expect(toast.error).toHaveBeenCalled())
    expect(toast.error.mock.calls[0][0]).toContain('foto del catálogo')
  })
})

describe('Acceso al módulo', () => {
  it('el menú muestra «Sitio Web» solo con el permiso del sitio', () => {
    const item = MASTER_SIDEBAR_LINKS.find((l) => l.href === '/website')
    expect(item?.permissions).toEqual(['manage:all:Website'])
  })

  it('la matriz de permisos describe el permiso nuevo', () => {
    expect(PERMISSIONS_DICT['manage:all:Website']?.name).toBe('Administrar el Sitio Web')
  })
})
