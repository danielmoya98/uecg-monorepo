import { useCallback, useEffect, useRef } from 'react'
import { useLocation, useRouteContext } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { driver, type Driver } from 'driver.js'
import { useWelcomeTourRequest, welcomeTourSeenKey } from '@/shared/ui/layout/welcome-tour.store'
import {
  SetupGuideService,
  WELCOME_TOUR_KEY,
  setupGuideQueryKey,
  type SetupGuideMap,
} from '@/shared/api/setup-guide.service'
import { buildWelcomeSteps } from '../lib/welcome-tour-steps'

/**
 * La dirección y la administración ya tienen la guía de puesta en marcha
 * (readiness), que aparece sola; a ellos esta guía no se les abre sola, pero la
 * pueden ver desde el menú de perfil.
 */
const SETUP_GUIDE_ROLES = new Set(['DIRECTOR', 'SUPER_ADMIN'])

/** Lo que este navegador recordaba antes de guardarse en la cuenta; se lee y se borra. */
const takeLegacySeen = (userId: string) => {
  try {
    const key = welcomeTourSeenKey(userId)
    const seen = localStorage.getItem(key) === '1'
    localStorage.removeItem(key)
    return seen
  } catch {
    return false
  }
}

/**
 * Guía de bienvenida por rol: recorre las secciones del menú que la persona ve y
 * los controles de la barra superior. Se abre sola una vez por CUENTA (en su
 * primer ingreso al panel, desde cualquier equipo) y se repite desde "Guía de uso"
 * en el menú de perfil.
 */
export function WelcomeTour() {
  const { user } = useRouteContext({ from: '/_authenticated' })
  const { pathname } = useLocation()
  const requestId = useWelcomeTourRequest((s) => s.requestId)
  const handledRequest = useRef(requestId)
  const driverRef = useRef<Driver | null>(null)

  const userId = user?.id
  const role = user?.role
  const autoOpens = Boolean(userId && role && !SETUP_GUIDE_ROLES.has(role))

  const queryClient = useQueryClient()
  const { data: savedGuide } = useQuery({
    queryKey: setupGuideQueryKey(userId),
    queryFn: SetupGuideService.get,
    staleTime: Infinity,
    enabled: autoOpens,
  })

  const markSeen = useCallback(() => {
    if (!userId) return
    const key = setupGuideQueryKey(userId)
    // Optimista: no vuelve a abrirse en esta sesión aunque la red falle.
    queryClient.setQueryData<SetupGuideMap>(key, (m) => ({ ...(m ?? {}), [WELCOME_TOUR_KEY]: 'COMPLETED' }))
    SetupGuideService.set(WELCOME_TOUR_KEY, 'COMPLETED')
      .then((map) => queryClient.setQueryData(key, map))
      .catch(() => {})
  }, [userId, queryClient])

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
        // Terminada o cerrada, cuenta como vista: no vuelve a abrirse sola en ningún equipo.
        markSeen()
        driverRef.current = null
      },
    })
    driverRef.current = d
    d.drive()
  }, [userId, role, markSeen])

  // Primera vez en el panel: se abre sola (con un respiro para que cargue el menú).
  // Solo con la respuesta de la cuenta a la vista: sin ella (red caída) no se insiste.
  useEffect(() => {
    if (!autoOpens || !userId || !savedGuide || pathname !== '/dashboard') return
    if (savedGuide[WELCOME_TOUR_KEY]) return
    if (takeLegacySeen(userId)) return markSeen() // ya la vio en este navegador antes del cambio
    const t = setTimeout(run, 800)
    return () => clearTimeout(t)
  }, [autoOpens, userId, savedGuide, pathname, run, markSeen])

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
