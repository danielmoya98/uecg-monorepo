import { useWorkingYear } from '../hooks/use-working-year'
import { useEffect, useRef } from 'react'
import { useLocation, useNavigate, useRouteContext } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { driver, type Driver } from 'driver.js'
import { useTourStore } from '../store/use-tour-store'
import { DIRECTOR_TOUR_STEPS } from '../constants/tour-steps'
import { AcademicYearsService } from '../api/academic-years.service'
import { SetupGuideService } from '../api/setup-guide.service'
import type { AcademicYearReadinessResponse, ReadinessStep } from '../types/academic-years.types'

/** Clave del recorrido de primer arranque (todavía no hay gestión escolar). */
const INITIAL_SETUP = 'initial-setup'

/** Índice del primer paso del tour que la base aún no da por hecho. */
function firstPendingStep(readiness: AcademicYearReadinessResponse | undefined): number {
  if (!readiness) return 1
  const byId = new Map((readiness.steps ?? []).map((s: ReadinessStep) => [s.id, s]))
  for (let i = 1; i < DIRECTOR_TOUR_STEPS.length; i++) {
    const step = byId.get(DIRECTOR_TOUR_STEPS[i].id)
    if (step && step.status !== 'COMPLETED') return i
  }
  return DIRECTOR_TOUR_STEPS.length - 1
}

export function TourOrchestrator() {
  const navigate = useNavigate()
  const location = useLocation()
  const { user } = useRouteContext({ from: '/_authenticated' })
  // El recorrido de preparación es de la gestión de trabajo, salvo que esté cerrada.
  const working = useWorkingYear()
  const wy = working.data
  const selectedYearId = working.isClosed ? null : (wy?.id ?? null)
  const selectedYear = wy?.year != null ? String(wy?.year) : null

  const isDirectorOrAdmin =
    user?.role === 'ADMINISTRADOR' ||
    user?.role === 'SUPER_ADMIN' ||
    user?.role === 'DIRECTOR'

  const {
    isActive,
    currentStepIndex,
    completedYears,
    dismissedYears,
    pausedAtStep,
    startTour,
    pauseTour,
    nextStep,
    prevStep,
    endTour,
    completeTourForYear,
    dismissTourForYear,
    syncedUserId,
    hydrate,
  } = useTourStore()

  // Si la guía ya se terminó u omitió se guarda en la cuenta, no en el navegador:
  // así no reaparece en cada equipo ni pasa de una cuenta a otra.
  const userId = user?.id ?? null
  const { data: savedGuide } = useQuery({
    queryKey: ['setupGuide', userId],
    queryFn: SetupGuideService.get,
    staleTime: Infinity,
    enabled: Boolean(isDirectorOrAdmin && userId),
  })
  useEffect(() => {
    if (userId && savedGuide) hydrate(userId, savedGuide)
  }, [userId, savedGuide, hydrate])
  const guideSynced = Boolean(userId) && syncedUserId === userId

  const { data: wizardData } = useQuery({
    queryKey: ['academicYearSetupWizard', selectedYearId],
    queryFn: () => AcademicYearsService.getReadiness(selectedYearId || undefined),
    staleTime: 30 * 1000,
    // En pausa (la directora llena un formulario) se vigila el avance para
    // avisarle cuando el paso queda hecho.
    refetchInterval: pausedAtStep !== null ? 5000 : false,
    enabled: Boolean(isDirectorOrAdmin && selectedYearId),
  })

  const driverRef = useRef<Driver | null>(null)
  const isNavigatingRef = useRef(false)

  // 1. Detección Inteligente y Auto-Inicio
  useEffect(() => {
    // En pausa la guía no se reabre sola: la directora decide con "Continuar guía".
    if (!isDirectorOrAdmin || isActive || pausedAtStep !== null) return
    // Mientras carga la gestión de trabajo no se sabe si existe alguna: sin esta
    // espera, cada recarga abría la guía desde cero aunque estuviera descartada.
    if (working.isLoading) return
    // Sin el estado de la cuenta no se sabe si la guía ya se cerró.
    if (!guideSynced) return

    // Caso de primer arranque (aún no se ha creado ninguna gestión escolar)
    if (!selectedYearId) {
      const isInitialDismissed = dismissedYears[INITIAL_SETUP] || completedYears[INITIAL_SETUP]
      if (!isInitialDismissed) {
        startTour(0)
      }
      return
    }

    if (!wizardData) return

    // Si ya está 100% completado en la BD, marcar como completado
    if (wizardData.percentage === 100) {
      if (!completedYears[selectedYearId]) {
        completeTourForYear(selectedYearId)
      }
      return
    }

    // Si aún no está al 100% y no ha sido omitido o completado
    const isCompleted = completedYears[selectedYearId]
    const isDismissed = dismissedYears[selectedYearId]

    if (!isCompleted && !isDismissed) {
      // Si no hay nada creado (0%), empezar desde la introducción
      startTour(wizardData.percentage === 0 ? 0 : firstPendingStep(wizardData))
    }
  }, [
    isDirectorOrAdmin,
    working.isLoading,
    guideSynced,
    selectedYearId,
    wizardData,
    isActive,
    completedYears,
    dismissedYears,
    pausedAtStep,
    startTour,
    completeTourForYear,
  ])

  // 2. Orquestador de Pasos y Navegación Multi-Página
  useEffect(() => {
    if (!isActive || !isDirectorOrAdmin) {
      if (driverRef.current) {
        driverRef.current.destroy()
        driverRef.current = null
      }
      return
    }

    const currentConfig = DIRECTOR_TOUR_STEPS[currentStepIndex]
    if (!currentConfig) {
      if (selectedYearId) completeTourForYear(selectedYearId)
      return
    }

    // Si el paso requiere estar en otra ruta, navegar primero
    if (location.pathname !== currentConfig.route) {
      isNavigatingRef.current = true
      navigate({ to: currentConfig.route }).then(() => {
        isNavigatingRef.current = false
      })
      return
    }

    // Ya estamos en la ruta correcta: buscar el elemento y montar Driver.js
    let attempts = 0
    let cancelled = false
    const maxAttempts = 30

    const mountStepDriver = () => {
      if (cancelled) return
      // Las páginas cargan por partes: se espera el botón real (~4,5 s) antes de
      // caer al enlace del menú.
      const primary = document.querySelector(currentConfig.selector)
      if (!primary && attempts < maxAttempts) {
        attempts++
        setTimeout(mountStepDriver, 150)
        return
      }
      const targetEl =
        primary ||
        document.querySelector(currentConfig.fallbackSelector) ||
        document.querySelector('#tour-year-selector')

      if (!targetEl) return

      if (driverRef.current) {
        driverRef.current.destroy()
      }

      const stepsMap = (wizardData?.steps || []).reduce<Record<string, ReadinessStep>>(
        (acc, s: ReadinessStep) => {
          acc[s.id] = s
          return acc
        },
        {}
      )

      const dbStep = stepsMap[currentConfig.id]
      const statusBadge = dbStep
        ? dbStep.status === 'COMPLETED'
          ? `<div class="tour-badge tour-badge-completed">✅ ${dbStep.progressLabel || 'Hito Completado'}</div>`
          : dbStep.status === 'IN_PROGRESS'
            ? `<div class="tour-badge tour-badge-progress">⚠️ ${dbStep.progressLabel || 'En Progreso'}</div>`
            : `<div class="tour-badge tour-badge-pending">⏳ ${dbStep.progressLabel || 'Pendiente de Configuración'}</div>`
        : ''

      const isFirst = currentStepIndex === 0
      const isLast = currentStepIndex === DIRECTOR_TOUR_STEPS.length - 1

      const actionBtnHtml = currentConfig.actionButtonSelector
        ? `
          <div class="mt-3 pt-2 border-t border-uecg-line">
            <button
              id="tour-action-trigger-btn"
              type="button"
              class="w-full py-2 px-3 text-micro font-black uppercase tracking-wider bg-blue-50 text-uecg-blue border border-blue-200 hover:bg-uecg-blue hover:text-white transition-colors cursor-pointer flex items-center justify-center gap-1.5"
            >
              👉 ${currentConfig.actionButtonLabel || 'Abrir Formulario'}
            </button>
          </div>
        `
        : ''

      const popoverHtml = `
        <div>
          ${statusBadge}
          <p class="text-xs text-uecg-gray leading-relaxed mt-1">
            ${currentConfig.description}
          </p>
          <div class="mt-2 text-micro font-bold text-uecg-blue bg-blue-50/50 p-2 border-l-2 border-uecg-blue">
            💡 <strong>Paso a seguir:</strong> ${currentConfig.actionHint}
          </div>
          ${actionBtnHtml}
        </div>
      `

      const d = driver({
        animate: true,
        allowClose: true,
        overlayColor: 'rgba(0, 0, 96, 0.45)',
        // Cada paso es un tour de un solo paso: driver.js mostraría "Done" y
        // "Previous". Los textos y botones se fijan aquí, en español.
        nextBtnText: isLast ? 'Finalizar guía ✓' : 'Siguiente paso →',
        doneBtnText: isLast ? 'Finalizar guía ✓' : 'Siguiente paso →',
        prevBtnText: '← Anterior',
        showButtons: isFirst ? ['next', 'close'] : ['next', 'previous', 'close'],
        disableButtons: [],
        showProgress: true,
        progressText: isFirst ? 'Introducción' : `Paso ${currentStepIndex} de ${DIRECTOR_TOUR_STEPS.length - 1}`,
        steps: [
          {
            element: targetEl as HTMLElement,
            popover: {
              title: currentConfig.title,
              description: popoverHtml,
              side: 'bottom',
              align: 'start',
              // En un tour de un solo paso driver.js deshabilita "Anterior";
              // aquí retrocede al paso anterior de la guía.
              onPopoverRender: (popover) => {
                if (isFirst) return
                popover.previousButton.disabled = false
                popover.previousButton.classList.remove('driver-popover-btn-disabled')
              },
              onNextClick: () => {
                d.destroy()
                if (isLast) {
                  completeTourForYear(selectedYearId ?? INITIAL_SETUP)
                } else {
                  nextStep()
                }
              },
              onPrevClick: () => {
                d.destroy()
                prevStep()
              },
              onCloseClick: () => {
                d.destroy()
                // Sin gestión aún (primer arranque) se recuerda como 'initial-setup'.
                dismissTourForYear(selectedYearId ?? INITIAL_SETUP)
                endTour()
              },
            },
          },
        ],
        onDestroyStarted: () => {
          // ESC o clic afuera: igual que la ×, para que el tour no quede activo
          // e invisible.
          d.destroy()
          dismissTourForYear(selectedYearId ?? INITIAL_SETUP)
          endTour()
        },
      })

      driverRef.current = d
      d.drive()

      // Añadir evento al botón de acción dentro del tooltip
      setTimeout(() => {
        const actionBtn = document.getElementById('tour-action-trigger-btn')
        if (actionBtn && currentConfig.actionButtonSelector) {
          actionBtn.onclick = () => {
            const realBtn = document.querySelector(
              currentConfig.actionButtonSelector!
            ) as HTMLElement
            if (realBtn) {
              // El tour se oculta para no tapar el formulario y vuelve solo
              // cuando este paso queda registrado.
              d.destroy()
              pauseTour(currentStepIndex)
              // Las pestañas (Radix) se activan con el foco; los botones, con clic.
              realBtn.focus()
              realBtn.click()
            }
          }
        }
      }, 100)
    }

    const timer = setTimeout(mountStepDriver, 200)
    return () => {
      cancelled = true
      clearTimeout(timer)
      if (driverRef.current) {
        driverRef.current.destroy()
        driverRef.current = null
      }
    }
  }, [
    isActive,
    isDirectorOrAdmin,
    currentStepIndex,
    location.pathname,
    navigate,
    selectedYearId,
    selectedYear,
    wizardData,
    nextStep,
    prevStep,
    endTour,
    pauseTour,
    completeTourForYear,
    dismissTourForYear,
  ])

  if (!isDirectorOrAdmin || isActive || pausedAtStep === null) return null

  // Guía en pausa mientras la directora llena un formulario: un aviso discreto
  // para continuar cuando termine (el paso se marca listo al registrarse).
  const pausedStep = DIRECTOR_TOUR_STEPS[pausedAtStep]
  const pausedDone =
    wizardData?.steps?.find((s: ReadinessStep) => s.id === pausedStep?.id)?.status === 'COMPLETED' ||
    (pausedStep?.id === 'academic_year' && Boolean(selectedYearId))
  return (
    <div
      role="status"
      className="fixed bottom-24 right-4 z-50 w-72 max-w-[calc(100vw-2rem)] border border-uecg-line bg-uecg-card shadow-xl p-4"
    >
      <p className="text-micro font-black uppercase tracking-widest text-uecg-blue">Guía en pausa</p>
      <p className="mt-1 text-xs font-bold text-uecg-text">{pausedStep?.title}</p>
      <p className="mt-0.5 text-xs text-uecg-secondary">
        {pausedDone ? 'Paso listo ✓ Puedes seguir agregando o continuar con la guía.' : 'Cuando termines, continúa con la guía.'}
      </p>
      <div className="mt-3 flex gap-2">
        <button
          type="button"
          onClick={() => startTour(firstPendingStep(wizardData))}
          className="flex-1 py-1.5 text-micro font-black uppercase tracking-wider bg-uecg-blue text-white hover:opacity-90 cursor-pointer"
        >
          Continuar guía
        </button>
        <button
          type="button"
          onClick={() => dismissTourForYear(selectedYearId ?? INITIAL_SETUP)}
          className="px-3 py-1.5 text-micro font-black uppercase tracking-wider border border-uecg-line text-uecg-gray hover:text-uecg-text cursor-pointer"
        >
          Cerrar
        </button>
      </div>
    </div>
  )
}
