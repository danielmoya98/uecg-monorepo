import { useState } from 'react'
import { useNavigate, useRouteContext, useSearch } from '@tanstack/react-router'
import type { DailyBlock } from '../types/attendance.types'

const TABS = ['today', 'monitor', 'scanner', 'departures', 'hallway', 'departures-history', 'justifications'] as const
export type AttendanceTab = (typeof TABS)[number]

export const useAttendanceWorkspace = () => {
  const { can } = useRouteContext({ from: '/_authenticated' })

  // La pestaña va en la dirección: un aviso abre «Justificaciones» directamente.
  const { tab } = useSearch({ strict: false }) as { tab?: string }
  const navigate = useNavigate()
  const managesDepartures = can('manage:all', 'Departure')
  const allowed = (t: string) =>
    t === 'departures-history'
      ? managesDepartures || can('read:all', 'Departure')
      : t === 'departures' || t === 'hallway'
        ? managesDepartures || can('create:any', 'Departure')
        : true
  const activeTab = TABS.find((t) => t === tab && allowed(t)) ?? 'today'
  const setActiveTab = (next: AttendanceTab) =>
    void navigate({ to: '.', search: next === 'today' ? {} : { tab: next }, resetScroll: false } as never)
  const [selectedBlock, setSelectedBlock] = useState<DailyBlock | null>(null)

  const canJustify = can('manage:all', 'Attendance')
  const isPowerUser = can('manage:all', 'Attendance') || can('read:all', 'Attendance')

  return {
    activeTab,
    setActiveTab,
    selectedBlock,
    setSelectedBlock,
    canJustify,
    isPowerUser,
  }
}
