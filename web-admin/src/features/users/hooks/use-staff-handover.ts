import { useQuery } from '@tanstack/react-query'
import { UsersService } from '../api/users.service'
import type { User } from '../types/users.types'

/**
 * Antes de dar de baja una cuenta: qué tiene a cargo en las gestiones abiertas y
 * a qué docentes activos se le puede traspasar.
 */
export function useStaffHandover(userId: string | undefined, enabled: boolean) {
  const duties = useQuery({
    queryKey: ['staffResponsibilities', userId],
    queryFn: () => UsersService.getResponsibilities(userId!),
    enabled: enabled && Boolean(userId),
    staleTime: 0,
  })

  const d = duties.data
  const hasTeaching = Boolean(d && (d.assignments.length > 0 || d.advisorOf.length > 0 || d.activeSubstitutions > 0))

  const teachers = useQuery({
    queryKey: ['handoverTeachers'],
    queryFn: () => UsersService.getAll(1, 200, '', 'DOCENTE'),
    enabled: enabled && hasTeaching,
    select: (res) =>
      ((res?.data ?? []) as User[]).filter((u) => u.status === 'ACTIVE' && u.id !== userId),
  })

  return {
    duties: d,
    isLoading: duties.isLoading,
    hasTeaching,
    teachers: teachers.data ?? [],
  }
}
