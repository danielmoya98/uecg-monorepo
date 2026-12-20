import { useState } from 'react'
import { UserCheck } from 'lucide-react'
import { DrawerShell } from '@/shared/ui/drawer-shell'
import type { TeacherAssignment } from '../types/teacher-assignments.types'
import { Spinner, Button, SwissFormSelect } from '@/shared/ui'
import type { User } from '@/features/users/types/users.types'
import { useResetOnChange } from '@/shared/hooks/use-reset-on-change'

interface ReassignTeacherDrawerProps {
  isOpen: boolean
  onClose: () => void
  assignment: TeacherAssignment | null
  teachers: User[]
  onConfirm: (payload: { id: string; teacherId: string }) => void
  isSubmitting: boolean
}

export const ReassignTeacherDrawer = ({
  isOpen,
  onClose,
  assignment,
  teachers,
  onConfirm,
  isSubmitting,
}: ReassignTeacherDrawerProps) => {
  const [selectedTeacherId, setSelectedTeacherId] = useState('')

  useResetOnChange([assignment?.id, assignment?.teacher.id], () => {
    if (assignment) setSelectedTeacherId(assignment.teacher.id)
  }, { immediate: true })

  if (!isOpen || !assignment) return null

  const handleSave = () => {
    if (selectedTeacherId && selectedTeacherId !== assignment.teacher.id) {
      onConfirm({ id: assignment.id, teacherId: selectedTeacherId })
    }
  }

  const isSaveDisabled =
    isSubmitting ||
    !selectedTeacherId ||
    selectedTeacherId === assignment.teacher.id

  return (
    <DrawerShell
      isOpen={isOpen}
      onClose={onClose}
      title="Cambiar docente"
      kicker="CARGA HORARIA"
      icon={<UserCheck className="w-5 h-5 text-white" />}
      headerVariant="dark"
      maxWidth="max-w-lg"
      isSubmitting={isSubmitting}
    >
      <div className="flex flex-col h-full justify-between bg-white dark:bg-uecg-card">
        {/* CUERPO DEL DRAWER */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 custom-scrollbar flex flex-col gap-6">
          {/* Ficha de Asignatura */}
          <div className="border border-uecg-line bg-gray-50 dark:bg-uecg-card/50 p-5 shadow-sm">
            <span className="text-micro font-bold text-uecg-gray uppercase tracking-widest block">
              Materia y curso
            </span>
            <p className="text-base font-black uppercase tracking-tight text-uecg-dark dark:text-uecg-text mt-1">
              {assignment.subject.name}
            </p>
            <p className="text-micro font-bold text-uecg-gray uppercase tracking-wider mt-1">
              {assignment.classroom.grade} "{assignment.classroom.section}" • {assignment.classroom.level}
            </p>
          </div>

          {/* Docente Actual */}
          <div>
            <span className="label-swiss !text-micro !mb-1.5 block">
              Docente actual
            </span>
            <p className="text-xs font-black uppercase text-uecg-gray dark:text-uecg-text tracking-wider bg-gray-100 dark:bg-uecg-surface p-3 border border-uecg-line dark:border-uecg-line-strong">
              {assignment.teacher.fullName}
            </p>
          </div>

          {/* Selector de Nuevo Docente */}
          <div>
            <label htmlFor="reassign-teacher" className="label-swiss !text-micro !mb-1.5 block">
              Nuevo docente
            </label>
            <SwissFormSelect
              id="reassign-teacher"
              value={selectedTeacherId}
              onChange={(e) => setSelectedTeacherId(e.target.value)}
              options={teachers.map((t) => ({ value: t.id, label: t.fullName }))}
              placeholder="Docente"
              disabled={isSubmitting}
            />
          </div>

          {/* Nota Institucional */}
          <p className="text-micro text-blue-900 dark:text-blue-200 font-medium leading-relaxed bg-blue-50 dark:bg-blue-950/40 border border-blue-100 dark:border-blue-900/60 p-4 shadow-sm">
            Las notas ya registradas se conservan y el horario del curso pasa al nuevo docente.
          </p>
        </div>

        {/* FOOTER BUTTONS GEOMÉTRICOS */}
        <div className="p-5 border-t border-uecg-line bg-gray-50 dark:bg-uecg-card flex gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="flex-1 py-3 text-caption font-bold uppercase tracking-widest border border-uecg-line bg-white dark:bg-uecg-surface hover:bg-gray-100 dark:hover:bg-uecg-line-strong text-uecg-gray dark:text-uecg-text shadow-sm disabled:opacity-50 outline-none cursor-pointer"
          >
            Cancelar
          </button>
          <Button variant="primary" size="lg"
            onClick={handleSave}
            disabled={isSaveDisabled} className="flex-1"
          >
            {isSubmitting ? (
              <Spinner size="sm" label="" />
            ) : (
              <UserCheck className="w-3.5 h-3.5" />
            )}
            Confirmar
          </Button>
        </div>
      </div>
    </DrawerShell>
  )
}

// Alias for backward compatibility
export const ReassignTeacherModal = ReassignTeacherDrawer
export default ReassignTeacherDrawer
