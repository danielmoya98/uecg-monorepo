import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, act } from '@testing-library/react'

const listeners = new Map<string, (d: unknown) => void>()
vi.mock('@/features/identity/providers/socket-provider', () => ({
  useSocket: () => ({ on: (e: string, cb: (d: unknown) => void) => listeners.set(e, cb), off: (e: string) => listeners.delete(e) }),
}))
vi.mock('@/shared/utils/sound', () => ({ playNotificationSound: vi.fn() }))
const download = vi.fn()
vi.mock('@/shared/utils/download', () => ({ downloadFileFromApi: (...a: unknown[]) => download(...a) }))
const { toast } = vi.hoisted(() => ({ toast: { loading: vi.fn(), success: vi.fn(), error: vi.fn(), warning: vi.fn() } }))
vi.mock('sonner', () => ({ toast }))

import { BackgroundExportsOrchestrator } from '../components/background-exports-orchestrator'
import { useExportsStore } from '@/shared/store/use-exports-store'
import { useDownloads } from '@/shared/lib/downloads'

beforeEach(() => {
  listeners.clear()
  download.mockReset()
  useDownloads.getState().reset()
  Object.values(toast).forEach((f) => f.mockReset())
})

describe('BackgroundExportsOrchestrator', () => {
  it('progreso de carnets: marca la exportación en curso y actualiza el mismo aviso', () => {
    render(<BackgroundExportsOrchestrator />)
    act(() => listeners.get('carnets-progress')!({ current: 5, total: 10, percentage: 50 }))
    expect(useExportsStore.getState().isCarnetsExporting).toBe(true)
    expect(toast.loading).toHaveBeenCalledWith('Generando Carnets QR: 50%', expect.objectContaining({ id: 'carnets-mass-export' }))
  })

  it('lote listo: no descarga solo; queda en el centro y el aviso ofrece la descarga', () => {
    render(<BackgroundExportsOrchestrator />)
    act(() => listeners.get('carnets-ready')!({ fileName: 'carnets.zip' }))
    expect(download).not.toHaveBeenCalled()
    expect(useDownloads.getState().jobs).toMatchObject([{ status: 'ready', fileName: 'carnets.zip' }])
    expect(useExportsStore.getState().isCarnetsExporting).toBe(false)
    const opts = toast.success.mock.calls[0][1] as { action: { onClick: () => void } }
    opts.action.onClick()
    expect(download).toHaveBeenCalledWith('/identity/export/zip/download/carnets.zip', 'carnets.zip')
  })

  it('lote con omitidos: avisa cuántos faltan y quiénes en vez de omitirlos en silencio', () => {
    render(<BackgroundExportsOrchestrator />)
    act(() =>
      listeners.get('carnets-ready')!({ fileName: 'c.zip', generated: 9, skipped: 1, skippedNames: ['Rojas Ana (1 A)'] }),
    )
    expect(toast.success).not.toHaveBeenCalled()
    expect(toast.warning).toHaveBeenCalledWith(
      expect.stringContaining('1 carnet'),
      expect.objectContaining({ description: expect.stringContaining('Rojas Ana') }),
    )
  })

  it('fallo de horarios: avisa con el mensaje del servidor', () => {
    render(<BackgroundExportsOrchestrator />)
    act(() => listeners.get('export-failed')!({ message: 'Sin aulas' }))
    expect(toast.error).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({ description: 'Sin aulas' }))
    expect(useDownloads.getState().jobs).toMatchObject([{ status: 'error', message: 'Sin aulas' }])
  })
})
