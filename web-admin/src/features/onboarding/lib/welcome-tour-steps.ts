import { MASTER_SIDEBAR_CATEGORIES } from '@/shared/constants/navigation'

export interface WelcomeStep {
  /** Sin elemento, driver.js muestra el globo centrado. */
  element?: Element
  title: string
  description: string
}

const ROLE_INTRO: Record<string, string> = {
  DOCENTE:
    'Desde aquí ves tu horario, pasas lista y registras las notas de tus cursos. Te mostramos dónde está cada cosa.',
  SECRETARIA:
    'Desde aquí inscribes estudiantes, mantienes sus fichas RUDE al día, atiendes las actualizaciones de los apoderados y generas los carnets. Te mostramos dónde está cada cosa.',
  REGENTE:
    'Desde aquí sigues la asistencia del colegio, registras la disciplina y citas a los padres. Te mostramos dónde está cada cosa.',
  DIRECTOR:
    'Desde aquí diriges la gestión escolar: planificación, personal, seguimiento y cierre del año. Te mostramos dónde está cada cosa.',
  ADMINISTRADOR:
    'Desde aquí administras cuentas, permisos y la configuración del colegio. Te mostramos dónde está cada cosa.',
  SUPER_ADMIN:
    'Desde aquí administras cuentas, permisos y la configuración del colegio. Te mostramos dónde está cada cosa.',
}

const CATEGORY_INTRO: Record<string, string> = {
  main: 'Tu resumen del día: lo pendiente y el estado de la gestión.',
  classroom_ops: 'Tu trabajo diario en el aula.',
  secretariat: 'Estudiantes, inscripciones y vida diaria del colegio.',
  academic_planning: 'La preparación del año: gestión, cursos, materias, carga horaria y horarios.',
  system_security: 'Cuentas, permisos y ajustes del sistema.',
}

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

export const isOnScreen = (el: Element | null): el is Element => {
  if (!el) return false
  const r = el.getBoundingClientRect()
  return r.width > 0 && r.height > 0 && r.right > 0 && r.left < window.innerWidth
}

/** Lista "Nombre — descripción" de los enlaces que la persona ve en una sección. */
function categoryList(categoryEl: Element, categoryId: string): string {
  const config = MASTER_SIDEBAR_CATEGORIES.find((c) => c.id === categoryId)
  const shown = new Set(
    Array.from(categoryEl.querySelectorAll('a[data-tour^="tour-nav-"]')).map((a) => a.getAttribute('data-tour')),
  )
  const items = (config?.items ?? []).filter((it) => shown.has(`tour-nav-${it.href.replace('/', '')}`))
  if (items.length === 0) return ''
  return `<ul class="tour-list">${items
    .map((it) => `<li><b>${escapeHtml(it.name)}</b>${it.desc ? ` — ${escapeHtml(it.desc)}` : ''}</li>`)
    .join('')}</ul>`
}

/**
 * Pasos de la guía de bienvenida a partir de lo que la persona tiene en pantalla:
 * solo las secciones del menú que su rol puede ver y los controles visibles de
 * la barra superior. En pantallas angostas el menú es un cajón y se explica
 * desde el botón que lo abre.
 */
export function buildWelcomeSteps(
  role: string | undefined,
  root: ParentNode = document,
  visible: (el: Element | null) => el is Element = isOnScreen,
): WelcomeStep[] {
  const steps: WelcomeStep[] = [
    {
      title: '👋 Bienvenida al sistema del colegio',
      description: ROLE_INTRO[role ?? ''] ?? 'Te mostramos dónde está cada cosa.',
    },
  ]

  const categories = Array.from(root.querySelectorAll('[data-tour-category]'))
  const sidebarVisible = categories.some((c) => visible(c))

  if (sidebarVisible) {
    for (const cat of categories) {
      if (!visible(cat)) continue
      const id = cat.getAttribute('data-tour-category') ?? ''
      const title = MASTER_SIDEBAR_CATEGORIES.find((c) => c.id === id)?.title ?? 'Menú'
      steps.push({
        element: cat,
        title,
        description: `${CATEGORY_INTRO[id] ?? ''}${categoryList(cat, id)}`,
      })
    }
  } else {
    const menuBtn = root.querySelector('[aria-label="Abrir menú de navegación"]')
    if (visible(menuBtn)) {
      const sections = categories
        .map((c) => MASTER_SIDEBAR_CATEGORIES.find((m) => m.id === c.getAttribute('data-tour-category'))?.title)
        .filter(Boolean)
      steps.push({
        element: menuBtn,
        title: 'Menú',
        description: `Aquí abres el menú con tus secciones${
          sections.length ? `: ${sections.map((s) => escapeHtml(s!)).join(', ')}` : ''
        }.`,
      })
    }
  }

  const topnav: Array<[string, string, string]> = [
    ['#tour-global-search', 'Buscador', 'Busca estudiantes, cursos o pantallas y salta directo. Atajo: Ctrl + K.'],
    ['#tour-year-selector', 'Gestión', 'La gestión escolar con la que trabajas. Todo lo que ves corresponde a la gestión elegida.'],
    ['[aria-label="Notificaciones"]', 'Avisos', 'Aquí llegan los avisos del colegio y lo que requiere tu atención.'],
    [
      '#user-profile-dropdown-button',
      'Tu perfil',
      'Tus datos, cambio de contraseña y cierre de sesión. Desde aquí puedes volver a ver esta guía cuando quieras ("Guía de uso").',
    ],
  ]
  for (const [selector, title, description] of topnav) {
    const el = root.querySelector(selector)
    if (visible(el)) steps.push({ element: el, title, description })
  }

  return steps
}
