import { describe, it, expect, beforeEach } from 'vitest'
import { buildWelcomeSteps } from '../lib/welcome-tour-steps'

const always = (el: Element | null): el is Element => el != null
const hidden = new Set<Element>()
const notHidden = (el: Element | null): el is Element => el != null && !hidden.has(el)

describe('buildWelcomeSteps', () => {
  beforeEach(() => {
    hidden.clear()
    document.body.innerHTML = `
      <nav>
        <div data-tour-category="main"><a data-tour="tour-nav-dashboard">Panel</a></div>
        <div data-tour-category="classroom_ops">
          <a data-tour="tour-nav-timetables">Mi Horario</a>
          <a data-tour="tour-nav-attendance">Tomar Asistencia</a>
          <a data-tour="tour-nav-grades">Libreta de Notas</a>
        </div>
      </nav>
      <button aria-label="Abrir menú de navegación"></button>
      <button id="tour-global-search"></button>
      <div id="tour-year-selector"></div>
      <button aria-label="Notificaciones"></button>
      <button id="user-profile-dropdown-button"></button>`
  })

  it('docente: bienvenida, sus secciones y la barra superior', () => {
    const steps = buildWelcomeSteps('DOCENTE', document, notHidden)
    hidden.add(document.querySelector('[aria-label="Abrir menú de navegación"]')!)
    const titles = buildWelcomeSteps('DOCENTE', document, notHidden).map((s) => s.title)
    expect(steps[0].element).toBeUndefined()
    expect(steps[0].description).toMatch(/pasas lista/)
    expect(titles).toEqual([
      '👋 Bienvenida al sistema del colegio',
      'Inicio',
      'Gestión de Aula',
      'Buscador',
      'Gestión',
      'Avisos',
      'Tu perfil',
    ])
  })

  it('lista solo las pantallas que la persona ve en la sección', () => {
    const aula = buildWelcomeSteps('DOCENTE', document, always).find((s) => s.title === 'Gestión de Aula')!
    expect(aula.description).toContain('Libreta de Notas')
    expect(aula.description).not.toContain('Sábanas de Notas')
  })

  it('pantalla angosta: el menú se explica desde el botón que lo abre', () => {
    document.querySelectorAll('[data-tour-category]').forEach((c) => hidden.add(c))
    hidden.add(document.querySelector('#tour-year-selector')!)
    const steps = buildWelcomeSteps('SECRETARIA', document, notHidden)
    const menu = steps.find((s) => s.title === 'Menú')!
    expect(menu.element?.getAttribute('aria-label')).toBe('Abrir menú de navegación')
    expect(menu.description).toContain('Gestión de Aula')
    expect(steps.some((s) => s.title === 'Gestión')).toBe(false)
  })

  it('rol sin texto propio usa la bienvenida genérica', () => {
    expect(buildWelcomeSteps('OTRO', document, always)[0].description).toBe('Te mostramos dónde está cada cosa.')
  })
})
