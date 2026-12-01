import { useQuery } from '@tanstack/react-query'
import { useAppStore } from '@/shared/store/use-app-store'
import { AcademicYearsService } from '../api/academic-years.service'
import type { AcademicYearData } from '../types/academic-years.types'

/** Lista de gestiones (compartida con el selector del encabezado). */
export function useAcademicYearsList() {
  return useQuery({
    queryKey: ['academicYears_topnav'],
    queryFn: () => AcademicYearsService.getAll(1, 20, ''),
    select: (r) => (r?.data ?? []) as AcademicYearData[],
    staleTime: 5 * 60 * 1000,
  })
}

/**
 * Gestión de trabajo: la que se eligió en el selector del encabezado o, si no
 * se eligió ninguna, la activa. Las pantallas de consulta (cursos, inscripciones,
 * notas, carga horaria, horarios…) muestran los datos de esta gestión.
 *
 * Devuelve la gestión con sus trimestres, con la misma forma que `getCurrent`.
 */
export function useWorkingYear() {
  const selectedYearId = useAppStore((s) => s.selectedYearId)
  const years = useAcademicYearsList()
  const list = years.data ?? []
  const picked = list.find((y) => y.id === selectedYearId)
  const fallback = list.find((y) => y.status === 'ACTIVE') ?? [...list].sort((a, b) => b.year - a.year)[0]
  const id = (picked ?? fallback)?.id

  // La clave empieza con 'currentAcademicYear' para que se refresque junto con
  // la gestión vigente cuando se abren o cierran trimestres.
  const detail = useQuery({
    queryKey: ['currentAcademicYear', 'working', id],
    queryFn: () => AcademicYearsService.getById(id!),
    enabled: !!id,
    staleTime: 5 * 60 * 1000,
  })

  const year = detail.data
  return {
    data: year,
    isLoading: years.isLoading || (!!id && detail.isLoading),
    /** Gestión cerrada: solo consulta. */
    isClosed: year?.status === 'CLOSED',
    /** Gestión en planificación: se prepara, aún no está activa. */
    isPlanning: year?.status === 'PLANNING',
    /** Es la gestión activa (la que usan la app móvil y la asistencia del día). */
    isActive: year?.status === 'ACTIVE',
  }
}
