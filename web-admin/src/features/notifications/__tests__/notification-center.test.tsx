import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider, createMemoryHistory, createRootRoute, createRoute, createRouter } from '@tanstack/react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NotificationsService } from '../api/notifications.service'
import NotificationCenterPage from '../components/notification-center-page'
import { dayTitle, groupNotifications, panelLink } from '../lib/notification-view'
import type { SystemNotification } from '../types/notifications.types'

// La prueba navega de verdad (el entorno común simula `useNavigate`).
vi.mock('@tanstack/react-router', async () => await vi.importActual('@tanstack/react-router'))

const n = (id: string, over: Partial<SystemNotification> = {}): SystemNotification => ({
  id, userId: 'u', type: 'ACTION_REQUIRED', category: 'ATTENDANCE', title: 'Solicitud de Justificación', message: `mensaje ${id}`,
  link: '/attendance?tab=justifications', read: false, createdAt: new Date(Date.now() - 1000).toISOString(), ...over,
})

describe('vista de notificaciones', () => {
  it('agrupa las repetidas del mismo día, sin mezclar leídas, otro día ni descargas', () => {
    const zip = { title: 'Carnets', metadata: { fileName: 'a.zip' } }
    const groups = groupNotifications([
      n('a'), n('b'), n('c', { read: true }), n('d', { createdAt: '2026-01-05T12:00:00Z' }), n('e', zip), n('f', zip),
    ])
    expect(groups.map((g) => g.items.map((x) => x.id).join())).toEqual(['a,b', 'c', 'd', 'e', 'f'])
  })

  it('separa los días en hora de Bolivia', () => {
    const now = new Date('2026-03-10T02:00:00Z') // 9 de marzo, 22:00 en Bolivia
    expect(dayTitle('2026-03-09T12:00:00Z', now)).toBe('Hoy')
    expect(dayTitle('2026-03-09T03:00:00Z', now)).toBe('Ayer')
  })

  it('solo sigue rutas del panel', () => {
    expect(panelLink('/grades?panel=requests')).toBe('/grades?panel=requests')
    for (const bad of ['//mal.test', 'https://mal.test', 'javascript:alert(1)', null]) expect(panelLink(bad)).toBeNull()
  })
})

describe('centro de notificaciones', () => {
  beforeEach(() => vi.restoreAllMocks())

  async function open(url: string) {
    const root = createRootRoute()
    const page = createRoute({ getParentRoute: () => root, path: '/notifications', component: NotificationCenterPage })
    const target = createRoute({ getParentRoute: () => root, path: '/attendance', component: () => null })
    const router = createRouter({ routeTree: root.addChildren([page, target]), history: createMemoryHistory({ initialEntries: [url] }) })
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <RouterProvider router={router as never} />
      </QueryClientProvider>,
    )
    return router
  }

  it('pide con los filtros de la dirección, y «Revisar» marca el grupo y abre la pestaña', async () => {
    const center = vi.spyOn(NotificationsService, 'center').mockResolvedValue({ items: [n('a'), n('b')], nextCursor: null, unread: { ATTENDANCE: 2 } })
    const setRead = vi.spyOn(NotificationsService, 'setRead').mockResolvedValue({ count: 2 })
    const router = await open('/notifications?category=ATTENDANCE&state=unread')
    expect(await screen.findByText('2 iguales')).toBeInTheDocument()
    expect(center.mock.calls[0][0]).toMatchObject({ category: 'ATTENDANCE', state: 'unread' })

    fireEvent.click(screen.getByRole('button', { name: 'Ver los 2' }))
    expect(screen.getByText(/mensaje b/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Revisar: Solicitud de Justificación' }))
    await waitFor(() => expect(setRead).toHaveBeenCalledWith(['a', 'b'], true))
    await waitFor(() => expect(router.state.location.href).toBe('/attendance?tab=justifications'))
  })

  it('«Ver más antiguas» pide desde la última recibida', async () => {
    const center = vi
      .spyOn(NotificationsService, 'center')
      .mockResolvedValueOnce({ items: [n('a')], nextCursor: 'a', unread: {} })
      .mockResolvedValueOnce({ items: [n('z', { title: 'Antigua' })], nextCursor: null, unread: {} })
    await open('/notifications')
    fireEvent.click(await screen.findByRole('button', { name: 'Ver más antiguas' }))
    expect(await screen.findByText('Antigua')).toBeInTheDocument()
    expect(center.mock.calls[1][1]).toBe('a')
    expect(screen.getByText('No hay más notificaciones.')).toBeInTheDocument()
  })
})
