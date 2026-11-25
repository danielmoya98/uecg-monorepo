import { create } from 'zustand'

export interface ExportProgress {
  current: number
  total: number
  percentage: number
}

interface ExportsState {
  isCarnetsExporting: boolean
  carnetsProgress: ExportProgress | null
  isTimetablesExporting: boolean
  timetablesProgress: ExportProgress | null
  setCarnetsExporting: (isExporting: boolean, progress?: ExportProgress | null) => void
  setTimetablesExporting: (isExporting: boolean, progress?: ExportProgress | null) => void
}

export const useExportsStore = create<ExportsState>((set) => ({
  isCarnetsExporting: false,
  carnetsProgress: null,
  isTimetablesExporting: false,
  timetablesProgress: null,
  setCarnetsExporting: (isExporting, progress = null) =>
    set({ isCarnetsExporting: isExporting, carnetsProgress: progress }),
  setTimetablesExporting: (isExporting, progress = null) =>
    set({ isTimetablesExporting: isExporting, timetablesProgress: progress }),
}))
