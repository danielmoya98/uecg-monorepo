import { useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useRouteContext } from '@tanstack/react-router'
import {
  LayoutDashboard,
  FileDown,
  Users,
  QrCode,
  UserCheck,
  ShieldCheck,
  Compass,
  History,
  ChevronDown,
} from 'lucide-react'
import { PageHeader } from '@/shared/ui/page-header'
import { AttendanceExportDialog } from './attendance-export-dialog'
import { AttendanceService } from '../api/attendance.service'
import type { AttendanceTab } from '../hooks/use-attendance-workspace'
import { Button, Tabs } from '@/shared/ui'

interface AttendanceHeaderProps {
  activeTab: AttendanceTab
  setActiveTab: (tab: AttendanceTab) => void
  canJustify: boolean
}

export const AttendanceHeader = ({
  activeTab,
  setActiveTab,
  canJustify,
}: AttendanceHeaderProps) => {
  const [exportOpen, setExportOpen] = useState(false)
  // La tarea delegada «Asistencia y justificaciones» no incluye las salidas.
  const { can } = useRouteContext({ from: '/_authenticated' })
  const managesDepartures = can('manage:all', 'Departure')
  const seesDepartures = managesDepartures || can('read:all', 'Departure')
  const recordsDepartures = managesDepartures || can('create:any', 'Departure')
  // Contador de solicitudes de tutores pendientes (misma consulta que la bandeja).
  const { data: pending = [] } = useQuery({
    queryKey: ['attendance_pending_justifications'],
    queryFn: AttendanceService.getPendingJustifications,
    enabled: canJustify,
    staleTime: 15000,
  })

  type TabDef = {
    id: AttendanceTab
    label: string
    icon: typeof Users
    badge?: number
  }
  // Visibles: solo lo que el Director usa a diario.
  const tabs: TabDef[] = [
    { id: 'today', label: 'Hoy', icon: LayoutDashboard },
    ...(canJustify
      ? [
          {
            id: 'justifications' as const,
            label: 'Justificaciones',
            icon: UserCheck,
            badge: pending.length,
          },
        ]
      : []),
    ...(seesDepartures ? [{ id: 'departures-history' as const, label: 'Portería', icon: History }] : []),
  ]
  // Herramientas operativas: agrupadas en un menú para no saturar la barra.
  const tools: TabDef[] = [
    { id: 'monitor', label: 'Monitor por Aula', icon: Users },
    { id: 'scanner', label: 'Estación QR', icon: QrCode },
    ...(recordsDepartures
      ? [
          { id: 'departures' as const, label: 'Retiro y Portería', icon: ShieldCheck },
          { id: 'hallway' as const, label: 'Inspector Pasillo', icon: Compass },
        ]
      : []),
  ]
  const activeTool = tools.find((t) => t.id === activeTab)
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  const menuButtonRef = useRef<HTMLButtonElement>(null)
  // La barra tiene overflow-x:auto y recortaría un menú absoluto: se posiciona
  // con `fixed` a partir de la posición del botón.
  const [menuPos, setMenuPos] = useState<{ top: number; right: number } | null>(null)

  const toggleMenu = () => {
    if (menuOpen) return setMenuOpen(false)
    const rect = menuButtonRef.current?.getBoundingClientRect()
    if (rect) setMenuPos({ top: rect.bottom + 4, right: window.innerWidth - rect.right })
    setMenuOpen(true)
  }

  useEffect(() => {
    if (!menuOpen) return
    const close = () => setMenuOpen(false)
    const onDown = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenuOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    window.addEventListener('resize', close)
    window.addEventListener('scroll', close, true)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
      window.removeEventListener('resize', close)
      window.removeEventListener('scroll', close, true)
    }
  }, [menuOpen])

  return (
    <>
      <PageHeader
        title="Gestión de Asistencia"
        description="Monitoreo de ingresos en tiempo real, lector de credenciales y registro de licencias."
      >
        <Button variant="secondary"
          onClick={() => setExportOpen(true)}
        >
          <FileDown className="w-4 h-4" /> Exportar planilla PDF
        </Button>
      </PageHeader>
      <AttendanceExportDialog open={exportOpen} onClose={() => setExportOpen(false)} />


      <div className="flex items-stretch border-b border-uecg-line">
        <Tabs
          aria-label="Secciones de asistencia"
          className="flex-1 min-w-0 [&>[role=tablist]]:border-b-0"
          value={activeTab}
          onValueChange={(v) => setActiveTab(v as typeof activeTab)}
          items={tabs.map((tab) => ({
            value: tab.id,
            label: tab.label,
            icon: <tab.icon className="w-4 h-4" />,
            badge: tab.badge || undefined,
          }))}
        />

        {/* Menú de herramientas operativas */}
        <div ref={menuRef} className="relative flex items-center ml-auto">
          <button
            ref={menuButtonRef}
            type="button"
            onClick={toggleMenu}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            aria-label={activeTool ? activeTool.label : 'Más herramientas'}
            className={`flex items-center gap-2 px-3 sm:px-5 py-4 font-black uppercase tracking-widest text-caption whitespace-nowrap outline-none cursor-pointer transition-colors ${
              activeTool
                ? 'text-uecg-blue bg-white shadow-[0_2px_8px_rgba(0,0,0,0.06)] border-b-2 border-uecg-blue'
                : 'text-uecg-gray hover:text-uecg-dark'
            }`}
          >
            {activeTool ? (
              <>
                <activeTool.icon className="w-4 h-4" />{' '}
                <span className="hidden sm:inline">{activeTool.label}</span>
              </>
            ) : (
              <>
                {/* En celular, las pestañas necesitan el ancho: el botón se acorta. */}
                <span className="hidden sm:inline">Más herramientas</span>
                <span className="sm:hidden">Más</span>
              </>
            )}
            <ChevronDown className={`w-4 h-4 transition-transform ${menuOpen ? 'rotate-180' : ''}`} />
          </button>

          {menuOpen && menuPos && (
            <div
              role="menu"
              style={{ position: 'fixed', top: menuPos.top, right: menuPos.right }}
              className="z-[100] w-60 bg-white border border-uecg-line shadow-lg"
            >
              {tools.map((tool) => {
                const ToolIcon = tool.icon
                return (
                  <button
                    key={tool.id}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setActiveTab(tool.id)
                      setMenuOpen(false)
                    }}
                    className={`w-full flex items-center gap-3 px-4 py-3 text-left text-caption font-black uppercase tracking-widest cursor-pointer hover:bg-gray-50 ${
                      activeTab === tool.id ? 'text-uecg-blue' : 'text-uecg-dark'
                    }`}
                  >
                    <ToolIcon className="w-4 h-4" /> {tool.label}
                  </button>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </>
  )
}

