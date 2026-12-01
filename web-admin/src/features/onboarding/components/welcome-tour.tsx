import { useCallback, useEffect, useRef } from 'react'
import { useLocation, useRouteContext } from '@tanstack/react-router'
import { driver, type Driver } from 'driver.js'
import { useWelcomeTourRequest, welcomeTourSeenKey } from '@/shared/ui/layout/welcome-tour.store'
import { buildWelcomeSteps } from '../lib/welcome-tour-steps'

/**
 * La dirección y la administración ya tienen la guía de puesta en marcha
 * (readiness), que aparece sola; a ellos esta guía no se les abre sola, pero la
 * pueden ver desde el menú de perfil.
 */
const SETUP_GUIDE_ROLES = new Set(['DIRECTOR', 'ADMINISTRADOR', 'SUPER_ADMIN'])

const readSeen = (key: string) => {
  try {
    return localStorage.getItem(key) === '1'
  } catch {
    return true // Sin almacenamiento no se insiste en cada visita.
  }
}
const writeSeen = (key: string) => {
  try {
    localStorage.setItem(key, '1')
  } catch {
    /* sin almacenamiento */
  }
}

/**
 * Guía de bienvenida por rol: recorre las secciones del menú que la persona ve y
 * los controles de la barra superior. Se abre sola una vez por usuario (en su
 * primer ingreso al panel) y se repite desde "Guía de uso" en el menú de perfil.
 */
export function WelcomeTour() {
  const { user } = useRouteContext({ from: '/_authenticated' })
  const { pathname } = useLocation()
  const requestId = useWelcomeTourRequest((s) => s.requestId)
  const handledRequest = useRef(requestId)
  const driverRef = useRef<Driver | null>(null)

  const userId = user?.id
  const role = user?.role

  const run = useCallback(() => {
    if (!userId || driverRef.current) return
    const steps = buildWelcomeSteps(role)
    const d = driver({
      animate: true,
      allowClose: true,
      overlayColor: 'rgba(0, 0, 96, 0.45)',
      showProgress: true,
      progressText: '{{current}} de {{total}}',
      nextBtnText: 'Siguiente →',
      prevBtnText: '← Anterior',
      doneBtnText: 'Listo ✓',
      steps: steps.map((s) => ({
        element: s.element,
        popover: { title: s.title, description: s.description, side: 'right', align: 'start' },
      })),
      onDestroyed: () => {
        // Terminada o cerrada, cuenta como vista: no vuelve a abrirse sola.
        writeSeen(welcomeTourSeenKey(userId))
        driverRef.current = null
      },
    })
    driverRef.current = d
    d.drive()
  }, [userId, role])

  // Primera vez en el panel: se abre sola (con un respiro para que cargue el menú).
  useEffect(() => {
    if (!userId || !role || SETUP_GUIDE_ROLES.has(role) || pathname !== '/dashboard') return
    if (readSeen(welcomeTourSeenKey(userId))) return
    const t = setTimeout(run, 800)
    return () => clearTimeout(t)
  }, [userId, role, pathname, run])

  // "Guía de uso" desde el menú de perfil.
  useEffect(() => {
    if (requestId === handledRequest.current) return
    // Se marca atendido al abrirse (no antes), para que el doble montaje de
    // StrictMode no lo descarte.
    const t = setTimeout(() => {
      handledRequest.current = requestId
      run()
    }, 150) // Deja cerrar el menú antes de medir.
    return () => clearTimeout(t)
  }, [requestId, run])

  useEffect(() => () => driverRef.current?.destroy(), [])

  return null
}
