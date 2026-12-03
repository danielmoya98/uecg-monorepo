import { create } from 'zustand'
import {
  SetupGuideService,
  WELCOME_TOUR_KEY,
  type SetupGuideMap,
  type SetupGuideState,
} from '@/shared/api/setup-guide.service'

/** Clave antigua: la guía se recordaba por navegador, no por cuenta. */
const LEGACY_STORAGE_KEY = 'uecg_director_tour_storage'

export interface TourState {
  isActive: boolean
  currentStepIndex: number
  completedYears: Record<string, boolean> // { [yearId]: true }
  dismissedYears: Record<string, boolean> // { [yearId]: true }
  /**
   * Cuenta cuyo estado (terminada u omitida, por gestión) ya se cargó de la API.
   * Hasta entonces la guía no se abre sola: no se sabe si ya se cerró.
   */
  syncedUserId: string | null
  /**
   * Paso en el que la directora abrió un formulario desde el tour. El tour se
   * oculta para no tapar el formulario y vuelve solo cuando ese paso queda hecho.
   */
  pausedAtStep: number | null
  hydrate: (userId: string, map: SetupGuideMap) => void
  pauseTour: (stepIndex: number) => void
  startTour: (fromStepIndex?: number) => void
  goToStep: (index: number) => void
  nextStep: () => void
  prevStep: () => void
  endTour: () => void
  completeTourForYear: (yearId: string) => void
  dismissTourForYear: (yearId: string) => void
  resetTourForYear: (yearId: string) => void
}

/** Guarda en la cuenta; si falla, la guía solo vuelve a ofrecerse en el próximo ingreso. */
function save(key: string, state: SetupGuideState | null) {
  SetupGuideService.set(key, state).catch(() => {})
}

/** Lo que este navegador recordaba antes de guardarse en la cuenta (se migra una vez). */
function takeLegacyState(): SetupGuideMap {
  const map: SetupGuideMap = {}
  try {
    const raw = localStorage.getItem(LEGACY_STORAGE_KEY)
    localStorage.removeItem(LEGACY_STORAGE_KEY)
    const state = raw ? JSON.parse(raw)?.state : null
    for (const k of Object.keys(state?.dismissedYears ?? {})) map[k] = 'DISMISSED'
    for (const k of Object.keys(state?.completedYears ?? {})) map[k] = 'COMPLETED'
  } catch {
    // Sin acceso al almacenamiento: no hay nada que migrar.
  }
  return map
}

const byState = (map: SetupGuideMap, state: SetupGuideState) =>
  Object.fromEntries(Object.entries(map).filter(([, v]) => v === state).map(([k]) => [k, true]))

export const useTourStore = create<TourState>()((set, get) => ({
  isActive: false,
  currentStepIndex: 0,
  completedYears: {},
  dismissedYears: {},
  syncedUserId: null,
  pausedAtStep: null,

  hydrate: (userId, serverMap) => {
    let map = serverMap
    // La guía de bienvenida no cuenta: lo que se migra es la de preparación.
    if (Object.keys(serverMap).every((k) => k === WELCOME_TOUR_KEY)) {
      map = takeLegacyState()
      for (const [k, v] of Object.entries(map)) save(k, v)
    }
    set({
      syncedUserId: userId,
      completedYears: byState(map, 'COMPLETED'),
      dismissedYears: byState(map, 'DISMISSED'),
      // Otra cuenta en el mismo navegador no hereda una guía abierta o en pausa.
      ...(get().syncedUserId !== userId ? { isActive: false, pausedAtStep: null, currentStepIndex: 0 } : {}),
    })
  },

  startTour: (fromStepIndex = 0) => {
    set({
      isActive: true,
      pausedAtStep: null,
      currentStepIndex: Math.max(0, fromStepIndex),
    })
  },

  pauseTour: (stepIndex: number) => {
    set({ isActive: false, pausedAtStep: stepIndex })
  },

  goToStep: (index: number) => {
    set({ currentStepIndex: index })
  },

  nextStep: () => {
    set((state) => ({ currentStepIndex: state.currentStepIndex + 1 }))
  },

  prevStep: () => {
    set((state) => ({
      currentStepIndex: Math.max(0, state.currentStepIndex - 1),
    }))
  },

  endTour: () => {
    set({ isActive: false, pausedAtStep: null })
  },

  completeTourForYear: (yearId: string) => {
    const dismissedYears = { ...get().dismissedYears }
    delete dismissedYears[yearId]
    set((state) => ({
      isActive: false,
      pausedAtStep: null,
      completedYears: { ...state.completedYears, [yearId]: true },
      dismissedYears,
    }))
    save(yearId, 'COMPLETED')
  },

  dismissTourForYear: (yearId: string) => {
    set((state) => ({
      isActive: false,
      pausedAtStep: null,
      dismissedYears: { ...state.dismissedYears, [yearId]: true },
    }))
    if (!get().completedYears[yearId]) save(yearId, 'DISMISSED')
  },

  resetTourForYear: (yearId: string) => {
    const state = get()
    const newCompleted = { ...state.completedYears }
    const newDismissed = { ...state.dismissedYears }
    delete newCompleted[yearId]
    delete newDismissed[yearId]
    set({
      completedYears: newCompleted,
      dismissedYears: newDismissed,
      currentStepIndex: 0,
      pausedAtStep: null,
      isActive: true,
    })
    save(yearId, null)
  },
}))
