import { useQuery } from '@tanstack/react-query'
import { AcademicYearsService } from '@/features/academic-years/api/academic-years.service'
import { trimesterOn } from '@/shared/lib/current-trimester'
import { todayIso } from '@/shared/lib/periods'
import { Tooltip } from '@/shared/ui/tooltip'

/**
 * Pie del menú: gestión activa, trimestre que se cursa y rol. No repite el nombre ni el cierre
 * de sesión, que ya están en la barra superior (DECISIONES_UX §4).
 */
export function SidebarFooter({ role, isExpanded }: { role: string; isExpanded: boolean }) {
  const { data, isPending, error } = useQuery({
    queryKey: ['currentAcademicYear'],
    queryFn: AcademicYearsService.getCurrent,
    staleTime: 5 * 60 * 1000,
    retry: false,
  })
  // La API responde 404 cuando ninguna gestión está activa; un corte de red no significa eso.
  const none = (error as { response?: { status?: number } } | null)?.response?.status === 404 || (!isPending && !error && !data)
  const year = data ? String(data.year) : null
  const period = data ? (trimesterOn(data.trimesters, todayIso()) ?? 'fuera de trimestre') : null

  if (!isExpanded) {
    return (
      <div className="relative z-10 border-t border-white/10 bg-black/20 py-4 text-center">
        <Tooltip side="right" content={[year && `Gestión ${year}, ${period}`, role].filter(Boolean).join(' · ')}>
          <span tabIndex={0} className="text-caption font-black text-white tabular-nums">
            {year ?? '—'}
          </span>
        </Tooltip>
      </div>
    )
  }

  return (
    <div className="relative z-10 border-t border-white/10 bg-black/20 px-5 py-4">
      <p className="text-caption font-bold text-white tabular-nums">
        {year ? `${year} · ${period}` : none ? 'Sin gestión activa' : error ? 'Gestión no disponible' : 'Cargando gestión…'}
      </p>
      <span className="mt-2 inline-block max-w-full truncate border border-white/20 bg-white/5 px-2 py-0.5 text-micro font-black uppercase tracking-widest text-white/90">
        {role}
      </span>
    </div>
  )
}
