import { create } from 'zustand'

/** Estado del menú lateral tipo cajón (pantallas menores a `lg`). */
interface MobileNavStore {
  isOpen: boolean
  open: () => void
  close: () => void
  toggle: () => void
}

export const useMobileNav = create<MobileNavStore>((set) => ({
  isOpen: false,
  open: () => set({ isOpen: true }),
  close: () => set({ isOpen: false }),
  toggle: () => set((s) => ({ isOpen: !s.isOpen })),
}))
