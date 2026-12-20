import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { AcademicYearsService } from '@/features/academic-years/api/academic-years.service'
import { ClassroomsService } from '@/features/classrooms/api/classrooms.service'

/** Gestión activa, curso de destino y estado de ingreso de una importación. */
export const useImportConfig = () => {
  const [status, setStatus] = useState('REVISION_SIE')
  const [classroomId, setClassroomId] = useState('')

  const { data: currentYear } = useQuery({
    queryKey: ['currentAcademicYear'],
    queryFn: AcademicYearsService.getCurrent,
    staleTime: 5 * 60 * 1000,
  })
  const academicYearId = currentYear?.id

  const { data: response } = useQuery({
    queryKey: ['classrooms_for_import', academicYearId],
    queryFn: () => ClassroomsService.getAll(1, 200, '', academicYearId, undefined, undefined, undefined, true),
    enabled: !!academicYearId,
    staleTime: 5 * 60 * 1000,
  })
  const classrooms = response?.data ?? []

  return {
    currentYear,
    status,
    setStatus,
    classroomId,
    setClassroomId,
    classrooms,
    classroom: classrooms.find((c) => c.id === classroomId) ?? null,
  }
}
