import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { GraduationCap, BellDot, Clock, FileDown, Loader2, ChevronDown } from 'lucide-react'
import { PageHeader, PageHeaderButton } from '@/shared/ui/page-header'

/**
 * Bandeja de solicitudes de corrección de notas (descongelamiento).
 * Oculta: el docente no tiene forma de crear solicitudes y las prórrogas cubren el caso.
 * Cambiar a true para volver a mostrarla.
 */
const SHOW_CHANGE_REQUESTS = false

interface GradesHeaderProps {
  canManageGrades: boolean
  pendingRequestsCount: number
  onOpenRequests: () => void
  onOpenExtensions: () => void
  /** Solo docentes: abre el formulario para pedir prórroga a Dirección */
  onRequestExtension?: () => void
  canExport?: boolean
  isExporting?: boolean
  canExportTrimester?: boolean
  canExportAnnual?: boolean
  onExport?: (type: 'TRIMESTER' | 'ANNUAL') => void
}

const ExportMenu = ({
  isExporting,
  canExportTrimester,
  canExportAnnual,
  onExport,
}: {
  isExporting: boolean
  canExportTrimester: boolean
  canExportAnnual: boolean
  onExport: (type: 'TRIMESTER' | 'ANNUAL') => void
}) => {
  const [open, setOpen] = useState(false)
  const [pos, setPos] = useState<{ top: number; left: number }>({ top: 0, left: 0 })
  const ref = useRef<HTMLDivElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  // El menú se pinta en un portal: el header recorta su contenido (overflow-hidden)
  useLayoutEffect(() => {
    if (!open || !ref.current) return
    const place = () => {
      const r = ref.current!.getBoundingClientRect()
      const width = 288
      setPos({
        top: r.bottom + 8,
        left: Math.max(8, Math.min(r.right - width, window.innerWidth - width - 8)),
      })
    }
    place()
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => {
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
    }
  }, [open])

  useEffect(() => {
    const close = (e: MouseEvent) => {
      const t = e.target as Node
      if (ref.current?.contains(t) || menuRef.current?.contains(t)) return
      setOpen(false)
    }
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', esc)
    }
  }, [])

  const items: Array<{ type: 'TRIMESTER' | 'ANNUAL'; title: string; hint: string; enabled: boolean }> = [
    {
      type: 'TRIMESTER',
      title: 'Sábana del trimestre',
      hint: canExportTrimester ? 'Notas por dimensión del trimestre elegido' : 'Elige un trimestre primero',
      enabled: canExportTrimester,
    },
    {
      type: 'ANNUAL',
      title: 'Resumen anual',
      hint: canExportAnnual ? 'Los 3 trimestres y el promedio anual' : 'Elige un curso primero',
      enabled: canExportAnnual,
    },
  ]

  return (
    <div ref={ref} className="relative w-full sm:w-auto">
      <PageHeaderButton
        id="btn-grade-sheet-export"
        onClick={() => setOpen((v) => !v)}
        icon={isExporting ? Loader2 : FileDown}
        variant="secondary"
      >
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
          Exportar PDF
          <ChevronDown className="w-3.5 h-3.5" />
        </span>
      </PageHeaderButton>
      {open &&
        createPortal(
        <div
          ref={menuRef}
          style={{ position: 'fixed', top: pos.top, left: pos.left, width: 288 }}
          className="z-[1000] border border-uecg-line bg-white shadow-xl"
        >
          {items.map((it) => (
            <button
              key={it.type}
              type="button"
              disabled={!it.enabled || isExporting}
              onClick={() => {
                setOpen(false)
                onExport(it.type)
              }}
              className="w-full text-left px-4 py-3 border-b last:border-b-0 border-uecg-line hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <span className="block text-xs font-black uppercase tracking-wider text-uecg-dark">
                {it.title}
              </span>
              <span className="block text-caption text-gray-500 mt-0.5">{it.hint}</span>
            </button>
          ))}
        </div>,
        document.body,
      )}
    </div>
  )
}

export const GradesHeader = ({
  canManageGrades,
  pendingRequestsCount,
  onOpenRequests,
  onOpenExtensions,
  onRequestExtension,
  canExport = false,
  isExporting = false,
  canExportTrimester = false,
  canExportAnnual = false,
  onExport,
}: GradesHeaderProps) => (
  <PageHeader
    breadcrumbs={[
      { label: 'EVALUACIÓN' },
      { label: 'CALIFICACIONES', href: '/grades' },
      { label: 'PLANILLAS TRIMESTRALES', icon: GraduationCap },
    ]}
    title="Planillas de Calificación"
    description="Registro y centralización de calificaciones trimestrales y promedios anuales según Ley 070."
  >
    <>
      {canExport && onExport && (
        <ExportMenu
          isExporting={isExporting}
          canExportTrimester={canExportTrimester}
          canExportAnnual={canExportAnnual}
          onExport={onExport}
        />
      )}
      {!canManageGrades && onRequestExtension && (
        <PageHeaderButton
          id="btn-request-extension"
          onClick={onRequestExtension}
          icon={Clock}
          variant="secondary"
        >
          Solicitar prórroga
        </PageHeaderButton>
      )}
      {canManageGrades && (
        <>
        <PageHeaderButton
          id="btn-grade-extensions"
          onClick={onOpenExtensions}
          icon={Clock}
          variant="secondary"
        >
          Prórrogas Docentes
        </PageHeaderButton>

        {SHOW_CHANGE_REQUESTS && (
        <div className="relative w-full sm:w-auto">
          <PageHeaderButton
            id="btn-grade-change-requests"
            data-tour="btn-grade-change-requests"
            onClick={onOpenRequests}
            icon={BellDot}
            variant="dark"
            hotkey="S"
          >
            Solicitudes de Cambio
          </PageHeaderButton>
          {pendingRequestsCount > 0 && (
            <span className="absolute -top-2 -right-2 bg-red-600 text-white font-black text-micro w-6 h-6 flex items-center justify-center border-2 border-white shadow-md animate-pulse">
              {pendingRequestsCount}
            </span>
          )}
        </div>
        )}
        </>
      )}
    </>
  </PageHeader>
)

