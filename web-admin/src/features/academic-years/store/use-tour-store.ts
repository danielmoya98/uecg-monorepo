import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export interface TourState {
  isActive: boolean
  currentStepIndex: number
  completedYears: Record<string, boolean> // { [yearId]: true }
  dismissedYears: Record<string, boolean> // { [yearId]: true }
  /**
   * Paso en el que la directora abrió un formulario desde el tour. El tour se
   * oculta para no tapar el formulario y vuelve solo cuando ese paso queda hecho.
   */
  pausedAtStep: number | null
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

export const useTourStore = create<TourState>()(
  persist(
    (set, get) => ({
      isActive: false,
      currentStepIndex: 0,
      completedYears: {},
      dismissedYears: {},
      pausedAtStep: null,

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
        set((state) => ({
          isActive: false,
          pausedAtStep: null,
          completedYears: { ...state.completedYears, [yearId]: true },
        }))
      },

      dismissTourForYear: (yearId: string) => {
        set((state) => ({
          isActive: false,
          pausedAtStep: null,
          dismissedYears: { ...state.dismissedYears, [yearId]: true },
        }))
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
      },
    }),
    {
      name: 'uecg_director_tour_storage',
      // Solo se recuerda qué gestiones ya se completaron u omitieron. Si la guía
      // está abierta o en pausa es de esta sesión: guardarlo hacía que, en el
      // mismo navegador, otra cuenta (p. ej. secretaría) heredara la guía abierta.
      partialize: (state) => ({
        completedYears: state.completedYears,
        dismissedYears: state.dismissedYears,
      }),
    }
  )
)
