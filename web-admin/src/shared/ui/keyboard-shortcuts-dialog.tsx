import { useEffect } from 'react'
import { Keyboard } from 'lucide-react'
import { HOTKEYS } from '../config/hotkeys'
import { modKeyLabel } from '../hooks/use-hotkey'
import { useHotkeyPreferences, useShortcutsHelp } from '../lib/hotkey-preferences'
import { Dialog } from './dialog'

const isTypingTarget = (t: EventTarget | null) => {
  const el = t as HTMLElement | null
  if (!el) return false
  return el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable
}

function Key({ children }: { children: React.ReactNode }) {
  // Siempre visible: aquí la tecla es el contenido, no una insignia de botón.
  return (
    <kbd className="inline-flex items-center justify-center min-w-6 font-mono text-micro font-black uppercase px-1.5 py-0.5 border border-uecg-line bg-uecg-surface text-uecg-text">
      {children}
    </kbd>
  )
}

/**
 * Ayuda «Atajos de teclado» (DECISIONES_UX §3.2–3.3). Lista el registro central
 * `shared/config/hotkeys.ts`. «?» la abre en todo el panel, salvo en las pantallas
 * que usan «?» para su propia guía (p. ej. Importar estudiantes).
 */
export function KeyboardShortcutsDialog() {
  const open = useShortcutsHelp((s) => s.open)
  const setOpen = useShortcutsHelp((s) => s.setOpen)
  const enabled = useHotkeyPreferences((s) => s.enabled)

  useEffect(() => {
    if (!enabled) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== '?' || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return
      if (isTypingTarget(e.target)) return
      if (document.querySelector('[aria-modal="true"], [role="dialog"][data-state="open"]')) return
      // Si la pantalla atiende «?» con su propia guía, esa gana (se resuelve tras todos los listeners).
      queueMicrotask(() => {
        if (!e.defaultPrevented) setOpen(true)
      })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [enabled, setOpen])

  const mod = modKeyLabel()
  return (
    <Dialog
      open={open}
      onOpenChange={setOpen}
      size="lg"
      icon={<Keyboard className="w-5 h-5" aria-hidden="true" />}
      title="Atajos de teclado"
      description={
        enabled
          ? 'Funcionan cuando no estás escribiendo en un campo ni tienes un panel abierto.'
          : 'Los atajos están desactivados en tus preferencias (menú de tema). Escape sigue funcionando.'
      }
    >
      <table className="w-full text-left" data-testid="shortcuts-table">
        <thead className="sr-only">
          <tr>
            <th>Tecla</th>
            <th>Acción</th>
            <th>Dónde</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-uecg-line">
          {HOTKEYS.map((h) => (
            <tr key={h.label} className={enabled || h.keys[0] === 'Esc' ? '' : 'opacity-50'}>
              <td className="py-2 pr-3 whitespace-nowrap align-top">
                <span className="inline-flex items-center gap-1">
                  {h.mod && (
                    <>
                      <Key>{mod}</Key>
                      <span className="text-micro text-uecg-gray">+</span>
                    </>
                  )}
                  {h.keys.map((k) => (
                    <Key key={k}>{k}</Key>
                  ))}
                </span>
              </td>
              <td className="py-2 pr-3 text-caption font-bold text-uecg-text align-top">{h.label}</td>
              <td className="py-2 text-micro text-uecg-gray align-top">{h.where}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Dialog>
  )
}
