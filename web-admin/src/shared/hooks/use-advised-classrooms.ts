import { useQuery } from '@tanstack/react-query'
import { api } from '@/shared/api/client'

export interface AdvisedClassroom {
  id: string
  level: string
  grade: string
  section: string
  shift: string
  students: number
}

/**
 * Cursos de la gestión activa que asesora el docente (los asigna Dirección en «Cursos y
 * paralelos»). Solo consulta con el permiso del docente: nadie más es asesor.
 */
export function useAdvisedClassrooms(permissions: readonly string[] = []) {
  return useQuery({
    queryKey: ['my-classroom'],
    queryFn: async () => (await api.get('/my-classroom')).data as AdvisedClassroom[],
    enabled: permissions.includes('read:own:Enrollment'),
    staleTime: 10 * 60_000,
  })
}
