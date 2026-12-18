import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, act, fireEvent } from '@testing-library/react'
import '@testing-library/jest-dom'
import { useHotkeyPreferences, useShortcutsHelp } from '@/shared/lib/hotkey-preferences'
import { useHotkey } from '@/shared/hooks/use-hotkey'
import { SwissKbd } from '@/shared/ui/swiss-kbd'
import { KeyboardShortcutsDialog } from '@/shared/ui/keyboard-shortcuts-dialog'

function Probe({ k, onFire }: { k: string; onFire: () => void }) {
  useHotkey(k, onFire)
  return null
}

const press = (key: string) => act(() => void window.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })))

describe('preferencias de teclado', () => {
  beforeEach(() => {
    localStorage.clear()
    act(() => {
      useHotkeyPreferences.getState().setEnabled(true)
      useHotkeyPreferences.getState().setShowKeys(true)
      useShortcutsHelp.getState().setOpen(false)
    })
  })

  it('apagar los atajos desactiva N pero no Escape', () => {
    const onN = vi.fn()
    const onEsc = vi.fn()
    render(<><Probe k="n" onFire={onN} /><Probe k="Escape" onFire={onEsc} /></>)
    act(() => useHotkeyPreferences.getState().setEnabled(false))
    press('n')
    press('Escape')
    expect(onN).not.toHaveBeenCalled()
    expect(onEsc).toHaveBeenCalledTimes(1)
    expect(JSON.parse(localStorage.getItem('uecg_hotkeys')!)).toEqual({ showKeys: true, enabled: false })
  })

  it('ocultar teclas quita la insignia pero el atajo sigue funcionando', () => {
    const onN = vi.fn()
    render(<><Probe k="n" onFire={onN} /><SwissKbd>N</SwissKbd></>)
    expect(screen.getByText('N')).toBeInTheDocument()
    act(() => useHotkeyPreferences.getState().setShowKeys(false))
    expect(screen.queryByText('N')).toBeNull()
    press('n')
    expect(onN).toHaveBeenCalledTimes(1)
  })

  it('«?» abre la ayuda con todos los atajos', async () => {
    render(<KeyboardShortcutsDialog />)
    press('?')
    await act(async () => {})
    expect(screen.getByRole('dialog', { name: 'Atajos de teclado' })).toBeInTheDocument()
    expect(screen.getByText('Buscador global del sistema')).toBeInTheDocument()
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' })
  })

  it('«?» no abre la ayuda si la pantalla la atiende con su propia guía', async () => {
    const onGuide = vi.fn()
    function PageGuide() {
      useHotkey('?', (e) => {
        e.preventDefault()
        onGuide()
      })
      return null
    }
    render(<><KeyboardShortcutsDialog /><PageGuide /></>)
    press('?')
    await act(async () => {})
    expect(onGuide).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})
