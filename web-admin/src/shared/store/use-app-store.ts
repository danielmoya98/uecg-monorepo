import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

interface AppState {
  /** Gestión elegida en el selector del encabezado (null = la activa). */
  selectedYear: string | null
  selectedYearId: string | null
  setSelectedYear: (year: string, id?: string) => void
  setSelectedYearId: (id: string | null) => void
}

/** sessionStorage puede no existir o fallar (modo privado): sin él, la elección dura hasta recargar. */
const safeSession = createJSONStorage(() => {
  try {
    const s = window.sessionStorage
    s.getItem('uecg_probe')
    return s
  } catch {
    const mem = new Map<string, string>()
    return {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => void mem.set(k, v),
      removeItem: (k: string) => void mem.delete(k),
    }
  }
})

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      selectedYear: null,
      selectedYearId: null,
      setSelectedYear: (year, id) =>
        set((state) => ({
          selectedYear: year,
          selectedYearId: id !== undefined ? id : state.selectedYearId,
        })),
      setSelectedYearId: (id) => set({ selectedYearId: id }),
    }),
    { name: 'uecg_working_year', storage: safeSession },
  ),
)
