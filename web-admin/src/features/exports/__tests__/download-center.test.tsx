import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen } from '@testing-library/react'
import '@testing-library/jest-dom'
import type { SystemNotification } from '@/features/notifications'

const state = vi.hoisted(() => ({ notifications: [] as unknown[] }))
vi.mock('@/features/notifications', () => ({ useNotifications: () => ({ notifications: state.notifications }) }))
const download = vi.hoisted(() => vi.fn())
vi.mock('@/shared/utils/download', () => ({ downloadFileFromApi: download, downloadBlob: vi.fn() }))

import { DownloadCenter } from '../components/download-center'
import { LOT_TTL_MS, lotsFromNotifications } from '../lib/server-lots'
import { resetDownloads, useDownloads } from '@/shared/lib/downloads'
import { useExportsStore } from '@/shared/store/use-exports-store'
import { usePdfPreview } from '@/shared/lib/pdf-preview'

const lotNotice = (fileName: string, at: number, patch: Partial<SystemNotification> = {}): SystemNotification => ({
  id: fileName, userId: 'u', type: 'SUCCESS', title: 'Listo', message: 'm', read: false,
  createdAt: new Date(at).toISOString(),
  metadata: { fileName, downloadEndpoint: `/identity/export/zip/download/${fileName}` },
  ...patch,
})
const open = () => fireEvent.click(screen.getByTestId('download-center'))

beforeEach(() => {
  state.notifications = []
  download.mockReset()
  resetDownloads()
})

describe('lotsFromNotifications', () => {
  it('toma solo lotes vigentes con una ruta de descarga conocida', () => {
    const now = Date.now()
    const list = lotsFromNotifications(
      [
        lotNotice('a.zip', now - 1000),
        lotNotice('viejo.zip', now - LOT_TTL_MS - 1),
        lotNotice('raro.zip', now, { metadata: { fileName: 'raro.zip', downloadEndpoint: '/otra/cosa' } }),
        lotNotice('x', now, { metadata: null }),
      ],
      now,
    )
    expect(list.map((j) => j.fileName)).toEqual(['a.zip'])
  })
})

describe('DownloadCenter', () => {
  it('vacío: explica qué aparecerá', () => {
    render(<DownloadCenter />)
    open()
    expect(screen.getByText('Todavía no generaste archivos')).toBeInTheDocument()
  })

  it('muestra avance, y Ver / Descargar / Reintentar según el estado', () => {
    const retry = vi.fn()
    const { upsert } = useDownloads.getState()
    act(() => {
      upsert({ id: '1', title: 'RUDE', status: 'running', percent: 40, progressText: '8 de 20' })
      upsert({ id: '2', title: 'Sábana', status: 'ready', blob: new Blob(['x']), fileName: 's.pdf' })
      upsert({ id: '3', title: 'Planilla', status: 'error', message: 'Sin registros', retry })
    })
    render(<DownloadCenter />)
    expect(screen.getByRole('button', { name: 'Descargas: 1 en curso' })).toBeInTheDocument()
    open()
    expect(screen.getByRole('progressbar', { name: 'Avance de RUDE' })).toHaveAttribute('aria-valuenow', '40')
    expect(screen.getByText('Generando 40% · 8 de 20')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }))
    expect(retry).toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Ver' }))
    expect(usePdfPreview.getState().file?.fileName).toBe('s.pdf')
  })

  it('recupera el lote del servidor, lo descarga y Limpiar lista lo oculta', () => {
    state.notifications = [lotNotice('a.zip', Date.now() - 1000)]
    render(<DownloadCenter />)
    open()
    fireEvent.click(screen.getByRole('button', { name: 'Descargar' }))
    expect(download).toHaveBeenCalledWith('/identity/export/zip/download/a.zip', 'a.zip')
    fireEvent.click(screen.getByRole('button', { name: 'Limpiar lista' }))
    expect(screen.queryByTestId('download-job')).toBeNull()
  })

  it('si se perdió el aviso en vivo, la notificación guardada cierra el lote en curso', () => {
    useExportsStore.setState({ isCarnetsExporting: true })
    useDownloads.getState().upsert({ id: 'lot-carnets', lot: 'carnets', title: 'Carnets', status: 'running', startedAt: Date.now() - 5000 })
    state.notifications = [lotNotice('a.zip', Date.now())]
    render(<DownloadCenter />)
    open()
    expect(screen.getAllByTestId('download-job')).toHaveLength(1)
    expect(screen.queryByRole('progressbar')).toBeNull()
    expect(useExportsStore.getState().isCarnetsExporting).toBe(false)
  })
})
