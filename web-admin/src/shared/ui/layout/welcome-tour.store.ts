import { create } from 'zustand'

/**
 * Pedido de "ver la guía de uso" desde el menú de perfil. Vive en shared porque
 * el menú (shared) no puede importar la feature que dibuja la guía.
 */
interface WelcomeTourRequest {
  /** Cambia en cada pedido; la guía se abre cuando ve un valor nuevo. */
  requestId: number
  request: () => void
}

export const useWelcomeTourRequest = create<WelcomeTourRequest>((set) => ({
  requestId: 0,
  request: () => set((s) => ({ requestId: s.requestId + 1 })),
}))

/** Dónde se recordaba antes (por navegador). Ahora se guarda en la cuenta; esto solo se migra. */
export const welcomeTourSeenKey = (userId: string) => `uecg_welcome_tour_seen:${userId}`
