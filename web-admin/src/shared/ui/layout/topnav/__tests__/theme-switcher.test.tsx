import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, fireEvent, within } from '@testing-library/react'
import { ThemeProvider } from '@/app/providers/theme-provider'
import ThemeSwitcher from '../theme-switcher'

let systemDark = false
const listeners = new Set<() => void>()

beforeEach(() => {
  localStorage.clear()
  document.documentElement.removeAttribute('data-theme')
  document.documentElement.removeAttribute('data-palette')
  systemDark = false
  listeners.clear()
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    get matches() {
      return query.includes('dark') ? systemDark : false
    },
    media: query,
    addEventListener: (_: string, cb: () => void) => listeners.add(cb),
    removeEventListener: (_: string, cb: () => void) => listeners.delete(cb),
  }))
})

const renderSwitcher = () =>
  render(
    <ThemeProvider>
      <ThemeSwitcher />
    </ThemeProvider>,
  )

describe('ThemeSwitcher · Claro / Oscuro / Sistema', () => {
  it('ofrece los tres modos y aplica el elegido al documento', () => {
    renderSwitcher()
    fireEvent.click(screen.getByRole('button', { name: /cambiar tema/i }))
    const modes = within(screen.getByRole('group', { name: 'Modo' }))
    expect(modes.getAllByRole('menuitemradio')).toHaveLength(3)

    fireEvent.click(modes.getByRole('menuitemradio', { name: /oscuro/i }))
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
    expect(document.documentElement.style.colorScheme).toBe('dark')
    expect(localStorage.getItem('uecg_theme')).toBe('dark')
  })

  it('en modo Sistema sigue el cambio del sistema operativo en vivo', () => {
    localStorage.setItem('uecg_theme', 'system')
    renderSwitcher()
    fireEvent.click(screen.getByRole('button', { name: /cambiar tema/i }))
    expect(within(screen.getByRole('group', { name: 'Modo' })).getByRole('menuitemradio', { name: /sistema/i })).toHaveAttribute(
      'aria-checked',
      'true',
    )

    systemDark = true
    listeners.forEach((cb) => cb())
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
  })

  it('con preferencia guardada arranca sin pasar por el tema claro', () => {
    localStorage.setItem('uecg_theme', 'dark')
    renderSwitcher()
    expect(screen.getByRole('button', { name: /tema: oscuro/i })).toBeInTheDocument()
  })})

describe('ThemeSwitcher · galería de temas', () => {
  it('ofrece 3 temas claros y 3 oscuros', () => {
    renderSwitcher()
    fireEvent.click(screen.getByRole('button', { name: /cambiar tema/i }))
    expect(within(screen.getByRole('group', { name: 'Temas claros' })).getAllByRole('menuitemradio')).toHaveLength(3)
    expect(within(screen.getByRole('group', { name: 'Temas oscuros' })).getAllByRole('menuitemradio')).toHaveLength(3)
  })

  it('elegir un tema oscuro pasa a oscuro, aplica la paleta y la recuerda', () => {
    localStorage.setItem('uecg_theme', 'light')
    renderSwitcher()
    fireEvent.click(screen.getByRole('button', { name: /cambiar tema/i }))
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Grafito' }))
    const root = document.documentElement
    expect(root.getAttribute('data-theme')).toBe('dark')
    expect(root.getAttribute('data-palette')).toBe('grafito')
    expect(localStorage.getItem('uecg_palette_dark')).toBe('grafito')
    expect(localStorage.getItem('uecg_theme')).toBe('dark')
    expect(screen.getByRole('menuitemradio', { name: 'Grafito' })).toHaveAttribute('aria-checked', 'true')
  })

  it('los temas base no llevan atributo de paleta', () => {
    localStorage.setItem('uecg_theme', 'light')
    localStorage.setItem('uecg_palette_light', 'pergamino')
    renderSwitcher()
    fireEvent.click(screen.getByRole('button', { name: /cambiar tema/i }))
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Clásico' }))
    expect(document.documentElement.hasAttribute('data-palette')).toBe(false)
    expect(localStorage.getItem('uecg_palette_light')).toBe('clasico')
  })

  it('en Sistema alterna entre el tema claro y el oscuro preferidos', () => {
    localStorage.setItem('uecg_theme', 'system')
    localStorage.setItem('uecg_palette_light', 'glaciar')
    localStorage.setItem('uecg_palette_dark', 'amatista')
    renderSwitcher()
    systemDark = true
    listeners.forEach((cb) => cb())
    expect(document.documentElement.getAttribute('data-palette')).toBe('amatista')
    systemDark = false
    listeners.forEach((cb) => cb())
    expect(document.documentElement.getAttribute('data-palette')).toBe('glaciar')
  })
})
