import { useEffect, useRef, useState } from 'react'
import { UserCheck, ChevronDown } from 'lucide-react'
import { DrawerShell } from '@/shared/ui/drawer-shell'
import type { TeacherAssignment } from '../types/teacher-assignments.types'
import { Spinner, Button } from '@/shared/ui'
import type { User } from '@/features/users/types/users.types'
import { useResetOnChange } from '@/shared/hooks/use-reset-on-change'

interface Option {
  value: string
  label: string
}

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
  const [isSelectOpen, setIsSelectOpen] = useState(false)
  const selectRef = useRef<HTMLDivElement>(null)

  useResetOnChange([assignment?.id, assignment?.teacher.id], () => {
    if (assignment) setSelectedTeacherId(assignment.teacher.id)
  }, { immediate: true })

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (selectRef.current && !selectRef.current.contains(event.target as Node)) {
        setIsSelectOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  if (!isOpen || !assignment) return null

  const teacherOptions: Option[] = teachers.map((t: User) => ({
    value: t.id,
    label: t.fullName,
  }))

  const selectedTeacherLabel =
    teacherOptions.find((o) => o.value === selectedTeacherId)?.label ||
    '-- SELECCIONAR NUEVO DOCENTE --'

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
      title="Reasignar Titular"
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
              Materia y Paralelo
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
              Docente Titular Actual:
            </span>
            <p className="text-xs font-black uppercase text-uecg-gray dark:text-uecg-text tracking-wider bg-gray-100 dark:bg-uecg-surface p-3 border border-uecg-line dark:border-uecg-line-strong">
              {assignment.teacher.fullName}
            </p>
          </div>

          {/* Selector de Nuevo Docente */}
          <div>
            <label className="label-swiss !text-micro !mb-1.5 block">
              Nuevo Docente a Asignar:
            </label>
            <div className="relative w-full" ref={selectRef}>
              <Button variant="secondary" size="lg"
                disabled={isSubmitting}
                onClick={() => setIsSelectOpen(!isSelectOpen)} className="w-full justify-between"
              >
                <span className="truncate">{selectedTeacherLabel}</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 shrink-0 transition-transform ${
                    isSelectOpen ? 'rotate-180 text-uecg-blue' : 'text-uecg-gray'
                  }`}
                />
              </Button>

              {isSelectOpen && (
                <div className="absolute top-full mt-1 left-0 w-full bg-white dark:bg-uecg-card border border-uecg-line dark:border-uecg-line-strong shadow-2xl z-[70] max-h-56 overflow-y-auto custom-scrollbar">
                  {teacherOptions.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => {
                        setSelectedTeacherId(opt.value)
                        setIsSelectOpen(false)
                      }}
                      className={`block w-full text-left px-4 py-3 text-micro font-bold uppercase tracking-widest transition-colors cursor-pointer ${
                        selectedTeacherId === opt.value
                          ? 'bg-uecg-blue text-white'
                          : 'text-uecg-gray dark:text-uecg-text hover:bg-gray-50 dark:hover:bg-uecg-surface hover:text-uecg-dark dark:hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Nota Institucional */}
          <p className="text-micro text-blue-900 dark:text-blue-200 font-medium leading-relaxed bg-blue-50 dark:bg-blue-950/40 border border-blue-100 dark:border-blue-900/60 p-4 shadow-sm">
            💡 <strong>Nota del Sistema:</strong> Al reasignar el docente, las calificaciones existentes se preservan y los casilleros de horarios asociados se actualizarán automáticamente.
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
