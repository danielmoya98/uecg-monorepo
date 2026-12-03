import { api } from '@/shared/api/client'

export type SetupGuideState = 'COMPLETED' | 'DISMISSED'
/** { [gestiónId | 'initial-setup' | 'welcome-tour']: estado } guardado en la cuenta del usuario. */
export type SetupGuideMap = Record<string, SetupGuideState>

/** Guía de bienvenida por rol: se ve una vez por cuenta, en cualquier equipo. */
export const WELCOME_TOUR_KEY = 'welcome-tour'
/** Misma consulta para la guía de dirección y la de bienvenida. */
export const setupGuideQueryKey = (userId: string | null | undefined) => ['setupGuide', userId] as const

export const SetupGuideService = {
  get: async (): Promise<SetupGuideMap> => {
    const response = await api.get('/users/profile/setup-guide')
    return response.data ?? {}
  },

  /** null vuelve a ofrecer la guía de esa gestión. */
  set: async (key: string, state: SetupGuideState | null): Promise<SetupGuideMap> => {
    const response = await api.put('/users/profile/setup-guide', { key, state })
    return response.data ?? {}
  },
}
