import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Check, Keyboard, Monitor, Moon, Sparkles, Sun, Volume2, VolumeX, type LucideIcon } from 'lucide-react'
import { AnimatePresence, m } from 'framer-motion'
import { useTheme, type ThemeMode } from '@/app/providers/theme-provider'
import { THEME_PALETTES, paletteById, type ThemePalette } from '@/shared/constants/theme-palettes'
import { MorphIcon } from '@/shared/ui'
import { cn } from '@/shared/utils/cn'
import { playUiSound, useUiSounds } from '@/shared/lib/ui-sounds'
import { shouldReduceMotion, useMotionPreference, type MotionPreference } from '@/shared/lib/motion-preference'
import { useHotkeyPreferences, useShortcutsHelp } from '@/shared/lib/hotkey-preferences'
import { Tooltip } from '../../tooltip'

const OPTIONS: { mode: ThemeMode; label: string; icon: typeof Sun }[] = [
  { mode: 'light', label: 'Claro', icon: Sun },
  { mode: 'dark', label: 'Oscuro', icon: Moon },
  { mode: 'system', label: 'Sistema', icon: Monitor },
]

/** Cambia el tema revelándolo con un círculo desde el clic (View Transitions API). */
function withThemeTransition(event: React.MouseEvent, apply: () => void) {
  const root = document.documentElement
  const doc = document as Document & { startViewTransition?: (cb: () => void) => { finished: Promise<void> } }
  if (!doc.startViewTransition || shouldReduceMotion()) {
    apply()
    return
  }
  // Origen y radio del círculo: desde el clic hasta la esquina más lejana.
  const x = event.clientX || window.innerWidth - 40
  const y = event.clientY || 32
  const r = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y))
  root.style.setProperty('--theme-x', `${x}px`)
  root.style.setProperty('--theme-y', `${y}px`)
  root.style.setProperty('--theme-r', `${r}px`)
  root.classList.add('theme-switching')
  const transition = doc.startViewTransition(() => {
    flushSync(apply)
  })
  transition.finished.finally(() => root.classList.remove('theme-switching'))
}

/**
 * Selector de apariencia: modo (Claro / Oscuro / Sistema) y galería de temas con una
 * vista previa en miniatura de cada uno. En «Sistema» se alterna entre el tema claro
 * y el oscuro preferidos.
 */
export default function ThemeSwitcher() {
  const { mode, theme, palette, lightPalette, darkPalette, setMode, setPalette } = useTheme()
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const chooseMode = (next: ThemeMode, event: React.MouseEvent) => {
    if (next === mode) return
    withThemeTransition(event, () => setMode(next))
  }

  const choosePalette = (p: ThemePalette, event: React.MouseEvent) => {
    if (p.id === palette && (mode === 'system' || mode === p.scheme)) return
    withThemeTransition(event, () => setPalette(p.id))
  }

  const current = OPTIONS.find((o) => o.mode === mode) ?? OPTIONS[2]
  const currentPalette = paletteById(palette)
  const ButtonIcon = mode === 'system' ? Monitor : theme === 'dark' ? Moon : Sun

  return (
    <div ref={rootRef} className="relative">
      <Tooltip content={open ? undefined : `Tema: ${currentPalette?.name ?? current.label}`}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Tema: ${current.label}${currentPalette ? ` (${currentPalette.name})` : ''}. Cambiar tema`}
        className="w-9 h-9 flex items-center justify-center border shadow-sm bg-uecg-card border-uecg-line text-uecg-gray hover:border-uecg-blue hover:text-uecg-blue transition-colors cursor-pointer"
      >
        <MorphIcon icon={ButtonIcon} size={16} strokeWidth={2} className={theme === 'dark' ? 'text-amber-400' : 'text-uecg-dark'} />
      </button>
      </Tooltip>

      <AnimatePresence>
        {open && (
          <m.div
            role="menu"
            aria-label="Apariencia"
            initial={{ opacity: 0, y: -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.14, ease: [0.25, 1, 0.5, 1] }}
            className="absolute right-0 mt-2 w-[min(340px,calc(100vw-2rem))] z-50 border border-uecg-line bg-uecg-elevated shadow-uecg p-3 origin-top-right flex flex-col gap-3"
          >
            <div role="group" aria-label="Modo" className="grid grid-cols-3 border border-uecg-line">
              {OPTIONS.map((o) => {
                const active = o.mode === mode
                return (
                  <button
                    key={o.mode}
                    type="button"
                    role="menuitemradio"
                    aria-checked={active}
                    onClick={(e) => chooseMode(o.mode, e)}
                    className={cn(
                      'flex items-center justify-center gap-1.5 h-9 text-micro font-black uppercase tracking-widest transition-colors cursor-pointer border-r border-uecg-line last:border-r-0',
                      active ? 'bg-uecg-blue text-uecg-on-blue' : 'text-uecg-text hover:bg-uecg-surface',
                    )}
                  >
                    <o.icon className="w-3.5 h-3.5" aria-hidden="true" />
                    {o.label}
                  </button>
                )
              })}
            </div>

            {(['light', 'dark'] as const).map((scheme) => {
              const preferred = scheme === 'light' ? lightPalette : darkPalette
              return (
                <div key={scheme} role="group" aria-label={scheme === 'light' ? 'Temas claros' : 'Temas oscuros'}>
                  <p className="text-micro font-black uppercase tracking-widest text-uecg-gray mb-1.5">
                    {scheme === 'light' ? 'Temas claros' : 'Temas oscuros'}
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {THEME_PALETTES.filter((p) => p.scheme === scheme).map((p) => {
                      const applied = p.id === palette
                      const chosen = p.id === preferred
                      return (
                        <button
                          key={p.id}
                          type="button"
                          role="menuitemradio"
                          aria-checked={applied}
                          aria-label={p.name}
                          title={p.description}
                          onClick={(e) => choosePalette(p, e)}
                          className={cn(
                            'group flex flex-col gap-1.5 p-1.5 border text-left transition-colors cursor-pointer',
                            applied ? 'border-uecg-blue bg-uecg-surface-tint' : 'border-uecg-line hover:border-uecg-line-strong',
                          )}
                        >
                          <Swatch palette={p} />
                          <span className="flex items-center gap-1 min-w-0">
                            <span className="truncate text-micro font-black uppercase tracking-wider text-uecg-text">{p.name}</span>
                            {chosen && <Check className={cn('w-3 h-3 shrink-0', applied ? 'text-uecg-blue' : 'text-uecg-gray')} aria-hidden="true" />}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                </div>
              )
            })}

            {mode === 'system' && (
              <p className="text-micro font-bold uppercase tracking-widest text-uecg-gray leading-relaxed border-t border-uecg-line pt-2">
                En «Sistema» se usa el tema claro u oscuro marcado según la configuración de Windows.
              </p>
            )}

            <MotionSelector />

            <SoundToggle />

            <KeyboardPreferences onOpenHelp={() => setOpen(false)} />
          </m.div>
        )}
      </AnimatePresence>
    </div>
  )
}

const MOTION_OPTIONS: { value: MotionPreference; label: string }[] = [
  { value: 'system', label: 'Sistema' },
  { value: 'on', label: 'Activadas' },
  { value: 'reduce', label: 'Reducidas' },
]

/**
 * Animaciones de la interfaz (contadores, transiciones, entradas). «Sistema» sigue
 * «reducir movimiento» de Windows; «Reducidas» las quita aunque el sistema no lo pida.
 */
function MotionSelector() {
  const preference = useMotionPreference((s) => s.preference)
  const setPreference = useMotionPreference((s) => s.setPreference)
  return (
    <div role="group" aria-label="Animaciones" className="flex flex-col gap-2 border-t border-uecg-line pt-3">
      <span className="flex items-center gap-2 min-w-0">
        <Sparkles className={cn('w-4 h-4 shrink-0', preference === 'reduce' ? 'text-uecg-gray' : 'text-uecg-blue')} aria-hidden="true" />
        <span className="flex flex-col min-w-0">
          <span className="text-micro font-black uppercase tracking-widest text-uecg-text">Animaciones</span>
          <span className="text-micro text-uecg-gray">Contadores, transiciones y entradas de los paneles</span>
        </span>
      </span>
      <div className="grid grid-cols-3 border border-uecg-line">
        {MOTION_OPTIONS.map((o) => {
          const active = o.value === preference
          return (
            <button
              key={o.value}
              type="button"
              role="menuitemradio"
              aria-checked={active}
              onClick={() => setPreference(o.value)}
              className={cn(
                'h-8 text-micro font-black uppercase tracking-widest transition-colors cursor-pointer border-r border-uecg-line last:border-r-0',
                active ? 'bg-uecg-blue text-uecg-on-blue' : 'text-uecg-text hover:bg-uecg-surface',
              )}
            >
              {o.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}

/** Interruptor de una preferencia personal del menú (sonidos, teclas, atajos). */
function PreferenceToggle({
  checked,
  onChange,
  icon: Icon,
  label,
  hint,
  bordered = true,
}: {
  checked: boolean
  onChange: (next: boolean) => void
  icon: LucideIcon
  label: string
  hint: string
  bordered?: boolean
}) {
  const enabled = checked
  return (
    <button
      type="button"
      role="menuitemcheckbox"
      aria-checked={enabled}
      onClick={() => onChange(!enabled)}
      className={cn('flex items-center justify-between gap-3 text-left cursor-pointer group', bordered && 'border-t border-uecg-line pt-3')}
    >
      <span className="flex items-center gap-2 min-w-0">
        <Icon className={cn('w-4 h-4 shrink-0', enabled ? 'text-uecg-blue' : 'text-uecg-gray')} aria-hidden="true" />
        <span className="flex flex-col min-w-0">
          <span className="text-micro font-black uppercase tracking-widest text-uecg-text">{label}</span>
          <span className="text-micro text-uecg-gray">{hint}</span>
        </span>
      </span>
      <span
        aria-hidden="true"
        className={cn(
          'relative h-5 w-9 shrink-0 border transition-colors',
          enabled ? 'bg-uecg-blue border-uecg-blue' : 'bg-uecg-surface border-uecg-line-strong',
        )}
      >
        <span
          className={cn(
            'absolute top-0.5 h-3.5 w-3.5 transition-all',
            enabled ? 'left-[18px] bg-uecg-on-blue' : 'left-0.5 bg-uecg-gray',
          )}
        />
      </span>
    </button>
  )
}

/** Activa o silencia los sonidos de los avisos; al activarlos se oye una muestra. */
function SoundToggle() {
  const enabled = useUiSounds((s) => s.enabled)
  const setEnabled = useUiSounds((s) => s.setEnabled)
  return (
    <PreferenceToggle
      checked={enabled}
      onChange={(next) => {
        setEnabled(next)
        if (next) playUiSound('success', { force: true })
      }}
      icon={enabled ? Volume2 : VolumeX}
      label="Sonidos de avisos"
      hint="Un tono distinto para éxito, error y advertencia"
    />
  )
}

/**
 * Teclado (DECISIONES_UX §3.2): dos interruptores separados. Ocultar las teclas no apaga
 * los atajos; apagar los atajos deja Escape funcionando. Enlace a la ayuda «?».
 */
function KeyboardPreferences({ onOpenHelp }: { onOpenHelp: () => void }) {
  const { showKeys, enabled, setShowKeys, setEnabled } = useHotkeyPreferences()
  const openHelp = useShortcutsHelp((s) => s.setOpen)
  return (
    <div role="group" aria-label="Teclado" className="flex flex-col gap-3 border-t border-uecg-line pt-3">
      <PreferenceToggle
        bordered={false}
        checked={enabled}
        onChange={setEnabled}
        icon={Keyboard}
        label="Atajos de teclado"
        hint="N nuevo, F buscar, Ctrl K buscador global…"
      />
      <PreferenceToggle
        bordered={false}
        checked={showKeys}
        onChange={setShowKeys}
        icon={Keyboard}
        label="Mostrar teclas en los botones"
        hint="Ocultarlas no apaga los atajos"
      />
      <button
        type="button"
        role="menuitem"
        onClick={() => {
          onOpenHelp()
          openHelp(true)
        }}
        className="self-start text-micro font-black uppercase tracking-widest text-uecg-blue hover:underline cursor-pointer"
      >
        Ver todos los atajos (?)
      </button>
    </div>
  )
}

/** Miniatura del panel con los colores del tema: barra lateral, fondo, tarjeta y acento. */
function Swatch({ palette }: { palette: ThemePalette }) {
  const { bg, card, accent, bar } = palette.swatch
  return (
    <span
      aria-hidden="true"
      className="relative flex h-12 w-full overflow-hidden border border-black/10 transition-transform duration-200 group-hover:scale-[1.03]"
      style={{ background: bg }}
    >
      <span className="w-3 h-full shrink-0" style={{ background: bar }} />
      <span className="flex-1 p-1.5 flex flex-col gap-1">
        <span className="h-1.5 w-2/3" style={{ background: accent }} />
        <span className="flex-1 flex flex-col gap-0.5 p-1" style={{ background: card }}>
          <span className="h-1 w-full opacity-25" style={{ background: accent }} />
          <span className="h-1 w-3/4 opacity-15" style={{ background: accent }} />
        </span>
      </span>
      <span className="absolute right-1.5 bottom-1.5 w-2.5 h-2.5 rounded-full" style={{ background: accent }} />
    </span>
  )
}
