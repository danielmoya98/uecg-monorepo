import { create } from 'zustand'

/** Qué horario imprime el PDF: el vigente (auto), el regular o el de invierno. */
export type TimetableVariant = 'auto' | 'normal' | 'winter'

export const useTimetableVariant = create<{ variant: TimetableVariant; setVariant: (v: TimetableVariant) => void }>(
  (set) => ({ variant: 'auto', setVariant: (variant) => set({ variant }) }),
)
