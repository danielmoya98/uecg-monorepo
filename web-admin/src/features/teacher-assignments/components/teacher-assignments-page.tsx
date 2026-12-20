import { SwissEmptyState } from '@/shared/ui'
import { useWorkingYear } from '@/features/academic-years/hooks/use-working-year'
import { useState } from 'react'
import { useRouteContext } from '@tanstack/react-router'
import { useAssignmentsData } from '../hooks/use-assignments-data'
import { useClassroomAssignments } from '../hooks/use-classroom-assignments'
import { useCloneDrawer } from '../hooks/use-clone-drawer'
import { AssignmentsHeader, NoActiveYearAlert, TeacherAssignmentsSkeleton } from './ui-parts'

import ClassroomSelector from './classroom-selector'
import AssignmentPanel from './assignment-panel'
import DeleteAssignmentDrawer from './delete-assignment-drawer'
import CloneAssignmentsDrawer from './clone-assignments-drawer'
import ReassignTeacherModal from './reassign-teacher-modal'
import { CreateSubstitutionDrawer } from './create-substitution-drawer'
import { useUrlFilters } from '@/shared/hooks/use-url-filters'
import type { TeacherAssignment } from '../types/teacher-assignments.types'

// El curso elegido no se borra con «Limpiar filtros».
const FILTERS = { level: '', course: '' }
const STICKY = ['course'] as const

export const TeacherAssignmentsPage = () => {
  // 1. Permisos ABAC mediante el contexto del Router
  const { can } = useRouteContext({ from: '/_authenticated' })
  // En una gestión cerrada la carga horaria es solo de consulta.
  const { isClosed } = useWorkingYear()
  const canManageAssignments = (can('manage:all', 'TeacherAssignment') || can('manage:all', 'all')) && !isClosed
  const seesAll = can('manage:all', 'TeacherAssignment') || can('manage:all', 'all')
  const canReadAssignments =
    can('manage:all', 'TeacherAssignment') ||
    can('read:all', 'TeacherAssignment') ||
    can('manage:all', 'all')

  // 2. Inyección de Dependencias de Servidor y Selección
  const { currentYear, isFixedBaseMode, classrooms, teachers, progress, isLoading } =
    useAssignmentsData(canManageAssignments, seesAll)

  // Curso, nivel y búsqueda viven en la URL: se conservan al recargar.
  const list = useUrlFilters(FILTERS, STICKY)
  const selectedClassroom = classrooms.find((c) => c.id === list.values.course) ?? classrooms[0] ?? null

  // 3. Obtener asignaciones y operaciones para el curso seleccionado
  const {
    assignments,
    subjects,
    periods,
    isStale,
    isFetchingAssignments,
    assignMutation,
    updateMutation,
    deleteMutation,
    cloneMutation,
  } = useClassroomAssignments(selectedClassroom, canManageAssignments)

  const { isCloneDrawerOpen, assignmentsToClone, handleOpenClone, closeCloneDrawer } =
    useCloneDrawer(canManageAssignments)

  // Drawer de Eliminación
  const [isDeleteOpen, setIsDeleteOpen] = useState(false)
  const [assignmentToDelete, setAssignmentToDelete] = useState<TeacherAssignment | null>(null)

  // Modal de Reasignación
  const [isReassignOpen, setIsReassignOpen] = useState(false)
  const [assignmentToReassign, setAssignmentToReassign] = useState<TeacherAssignment | null>(null)

  // Drawer de Suplencias y Relevos
  const [isSubstitutionOpen, setIsSubstitutionOpen] = useState(false)
  const [assignmentForSubstitution, setAssignmentForSubstitution] = useState<TeacherAssignment | null>(null)

  const handleDeleteRequest = (assignment: TeacherAssignment) => {
    setAssignmentToDelete(assignment)
    setIsDeleteOpen(true)
  }

  const handleDeleteConfirm = (id: string) => {
    deleteMutation.mutate(id, {
      onSuccess: () => {
        setIsDeleteOpen(false)
        setAssignmentToDelete(null)
      },
    })
  }

  const handleReassignRequest = (assignment: TeacherAssignment) => {
    setAssignmentToReassign(assignment)
    setIsReassignOpen(true)
  }

  const handleReassignConfirm = ({ id, teacherId }: { id: string; teacherId: string }) => {
    updateMutation.mutate(
      { id, teacherId },
      {
        onSuccess: () => {
          setIsReassignOpen(false)
          setAssignmentToReassign(null)
        },
      }
    )
  }

  const handleSubstitutionRequest = (assignment: TeacherAssignment) => {
    setAssignmentForSubstitution(assignment)
    setIsSubstitutionOpen(true)
  }

  // Guard de acceso restringido en UI en caso de bypass del router
  if (!canReadAssignments) {
    return (
      <div className="border border-uecg-line bg-uecg-card w-full min-h-[400px] flex items-center justify-center">
        <SwissEmptyState variant="no-permission" title="Tu rol no tiene acceso a la carga horaria" />
      </div>
    )
  }

  if (isLoading) {
    return <TeacherAssignmentsSkeleton />
  }


  if (!currentYear) {
    return <NoActiveYearAlert />
  }

  return (
    <div className="flex flex-col gap-6 w-full animate-in fade-in duration-300">
      <AssignmentsHeader year={currentYear.year} canManage={canManageAssignments} />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pb-20">
        {/* COLUMNA IZQUIERDA (Selector de Cursos) */}
        <div className="lg:col-span-4">
          <ClassroomSelector
            classrooms={classrooms}
            selectedId={selectedClassroom?.id}
            onSelect={(c) => list.set({ course: c.id })}
            search={list.text}
            onSearchChange={list.setText}
            level={list.values.level}
            onLevelChange={(level) => list.set({ level })}
            onClearFilters={list.clear}
            progress={progress}
          />
        </div>

        {/* COLUMNA DERECHA (Panel Detallado) */}
        <div className="lg:col-span-8 min-w-0">
          <AssignmentPanel
            classroom={selectedClassroom}
            teachers={teachers}
            isFixedBaseMode={isFixedBaseMode}
            canManage={canManageAssignments}
            assignments={assignments}
            subjects={subjects}
            periods={periods}
            isStale={isStale}
            isFetchingAssignments={isFetchingAssignments}
            onAssign={(formData) => {
              if (selectedClassroom) {
                assignMutation.mutate({
                  classroomId: selectedClassroom.id,
                  subjectId: formData.subjectId,
                  teacherId: formData.teacherId,
                })
              }
            }}
            isAssignPending={assignMutation.isPending}
            onDeleteRequest={handleDeleteRequest}
            onReassignRequest={handleReassignRequest}
            onSubstitutionRequest={handleSubstitutionRequest}
            onOpenCloneDrawer={handleOpenClone}
          />
        </div>
      </div>

      {/* Modal de Reasignación de Docente */}
      {canManageAssignments && (
        <ReassignTeacherModal
          isOpen={isReassignOpen}
          onClose={() => {
            setIsReassignOpen(false)
            setAssignmentToReassign(null)
          }}
          assignment={assignmentToReassign}
          teachers={teachers}
          onConfirm={handleReassignConfirm}
          isSubmitting={updateMutation.isPending}
        />
      )}

      {/* Drawer de Confirmación de Borrado */}
      {canManageAssignments && (
        <DeleteAssignmentDrawer
          isOpen={isDeleteOpen}
          onClose={() => setIsDeleteOpen(false)}
          assignment={assignmentToDelete}
          onConfirm={handleDeleteConfirm}
          isSubmitting={deleteMutation.isPending}
        />
      )}

      {/* Drawer de Clonación Inteligente */}
      {canManageAssignments && (
        <CloneAssignmentsDrawer
          isOpen={isCloneDrawerOpen}
          onClose={closeCloneDrawer}
          sourceClassroom={selectedClassroom}
          currentAssignments={assignmentsToClone}
          teachers={teachers}
          classrooms={classrooms}
          onClone={(payload) => {
            cloneMutation.mutate(payload, {
              onSuccess: () => {
                closeCloneDrawer()
              },
            })
          }}
          isSubmitting={cloneMutation.isPending}
        />
      )}

      {/* Drawer de Gestión de Suplencias y Relevos */}
      {canManageAssignments && (
        <CreateSubstitutionDrawer
          isOpen={isSubstitutionOpen}
          onClose={() => {
            setIsSubstitutionOpen(false)
            setAssignmentForSubstitution(null)
          }}
          assignment={assignmentForSubstitution}
          teachers={teachers}
        />
      )}
    </div>
  )
}

export default TeacherAssignmentsPage
