import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { DEFAULT_PALETTE, paletteById, type ThemeScheme } from '@/shared/constants/theme-palettes'

/** Preferencia elegida por el usuario. */
export type ThemeMode = 'light' | 'dark' | 'system'
/** Tema que realmente se pinta. */
export type ResolvedTheme = ThemeScheme

interface ThemeContextType {
  /** Preferencia guardada (incluye «system»). */
  mode: ThemeMode
  /** Esquema aplicado ahora mismo (claro u oscuro). */
  theme: ResolvedTheme
  /** Tema (paleta) aplicado ahora mismo, p. ej. «pergamino». */
  palette: string
  /** Tema claro y oscuro preferidos (en «Sistema» se alterna entre ambos). */
  lightPalette: string
  darkPalette: string
  setMode: (mode: ThemeMode) => void
  /** Elige un tema: fija su esquema (salvo en «Sistema») y lo recuerda como preferido. */
  setPalette: (id: string) => void
  /** Compatibilidad: fija claro u oscuro explícitamente. */
  setTheme: (theme: ResolvedTheme) => void
  toggleTheme: () => void
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined)

/** Mismas claves que lee el script de index.html antes de pintar. */
const THEME_STORAGE_KEY = 'uecg_theme'
const PALETTE_KEY: Record<ThemeScheme, string> = { light: 'uecg_palette_light', dark: 'uecg_palette_dark' }

const media = () => window.matchMedia('(prefers-color-scheme: dark)')

function read(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}
function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    /* almacenamiento no disponible: el tema se aplica igual en esta sesión */
  }
}

function readStoredMode(): ThemeMode {
  const v = read(THEME_STORAGE_KEY)
  return v === 'light' || v === 'dark' || v === 'system' ? v : 'system'
}
function readStoredPalette(scheme: ThemeScheme): string {
  const p = paletteById(read(PALETTE_KEY[scheme]))
  return p && p.scheme === scheme ? p.id : DEFAULT_PALETTE[scheme]
}

const resolve = (mode: ThemeMode): ResolvedTheme =>
  mode === 'system' ? (media().matches ? 'dark' : 'light') : mode

/** Aplica esquema y paleta al documento (atributos + color-scheme para controles nativos). */
function applyTheme(theme: ResolvedTheme, palette: string) {
  const root = document.documentElement
  root.setAttribute('data-theme', theme)
  if (palette === DEFAULT_PALETTE[theme]) root.removeAttribute('data-palette')
  else root.setAttribute('data-palette', palette)
  root.style.colorScheme = theme
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  // Estado inicial síncrono: el script de index.html ya aplicó el tema (sin destello).
  const [mode, setModeState] = useState<ThemeMode>(readStoredMode)
  const [theme, setResolved] = useState<ResolvedTheme>(() => resolve(readStoredMode()))
  const [lightPalette, setLightPalette] = useState(() => readStoredPalette('light'))
  const [darkPalette, setDarkPalette] = useState(() => readStoredPalette('dark'))
  const palette = theme === 'dark' ? darkPalette : lightPalette

  const setMode = useCallback(
    (next: ThemeMode) => {
      write(THEME_STORAGE_KEY, next)
      const resolved = resolve(next)
      applyTheme(resolved, resolved === 'dark' ? darkPalette : lightPalette)
      setModeState(next)
      setResolved(resolved)
    },
    [lightPalette, darkPalette],
  )

  const setPalette = useCallback(
    (id: string) => {
      const p = paletteById(id)
      if (!p) return
      write(PALETTE_KEY[p.scheme], p.id)
      if (p.scheme === 'light') setLightPalette(p.id)
      else setDarkPalette(p.id)
      // En «Sistema» se respeta el esquema del equipo; si no, el tema elegido manda.
      const nextMode: ThemeMode = mode === 'system' ? 'system' : p.scheme
      const resolved = resolve(nextMode)
      if (nextMode !== mode) write(THEME_STORAGE_KEY, nextMode)
      setModeState(nextMode)
      setResolved(resolved)
      const light = p.scheme === 'light' ? p.id : lightPalette
      const dark = p.scheme === 'dark' ? p.id : darkPalette
      applyTheme(resolved, resolved === 'dark' ? dark : light)
    },
    [mode, lightPalette, darkPalette],
  )

  // En modo «Sistema» se sigue el cambio de Windows en vivo.
  useEffect(() => {
    if (mode !== 'system') return
    const mq = media()
    const onChange = () => {
      const resolved: ResolvedTheme = mq.matches ? 'dark' : 'light'
      applyTheme(resolved, resolved === 'dark' ? darkPalette : lightPalette)
      setResolved(resolved)
    }
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [mode, lightPalette, darkPalette])

  const value = useMemo<ThemeContextType>(
    () => ({
      mode,
      theme,
      palette,
      lightPalette,
      darkPalette,
      setMode,
      setPalette,
      setTheme: (t) => setMode(t),
      toggleTheme: () => setMode(theme === 'dark' ? 'light' : 'dark'),
    }),
    [mode, theme, palette, lightPalette, darkPalette, setMode, setPalette],
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useTheme() {
  const context = useContext(ThemeContext)
  if (!context) {
    throw new Error('useTheme debe usarse dentro de ThemeProvider')
  }
  return context
}
