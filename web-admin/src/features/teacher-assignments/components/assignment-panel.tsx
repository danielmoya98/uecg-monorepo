import { useEffect } from 'react'
import { CheckCircle2, Copy, GraduationCap, MapPin, Plus, Sun, UserRound } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import * as z from 'zod'
import { Button, LevelBadge, SwissEmptyState, SwissFormSelect } from '@/shared/ui'
import { shiftLabel } from '@/shared/lib/shift-label'
import { GRADE_DISPLAY_MAP, type Classroom } from '@/features/classrooms/types/classrooms.types'
import type { Subject } from '@/features/subjects/types/subjects.types'
import type { User } from '@/features/users/types/users.types'
import type { TeacherAssignment } from '../types/teacher-assignments.types'
import AssignmentsTable from './assignments-table'

const assignSchema = z.object({
  subjectId: z.string().min(1, 'Elige una materia'),
  teacherId: z.string().min(1, 'Elige un docente'),
})

type AssignFormValues = z.infer<typeof assignSchema>
const EMPTY_FORM: AssignFormValues = { subjectId: '', teacherId: '' }

interface AssignmentPanelProps {
  classroom: Classroom | null
  teachers: User[]
  isFixedBaseMode?: boolean
  canManage: boolean
  assignments: TeacherAssignment[]
  subjects: Subject[]
  /** Períodos por semana de cada asignación. */
  periods?: ReadonlyMap<string, number>
  isFetchingAssignments: boolean
  /** La lista mostrada es la del curso anterior mientras llega la del nuevo. */
  isStale?: boolean
  onAssign: (formData: AssignFormValues) => void
  isAssignPending: boolean
  onDeleteRequest: (assignment: TeacherAssignment) => void
  onReassignRequest?: (assignment: TeacherAssignment) => void
  onSubstitutionRequest?: (assignment: TeacherAssignment) => void
  onOpenCloneDrawer: (assignments: TeacherAssignment[]) => void
}

export const AssignmentPanel = ({
  classroom,
  teachers,
  isFixedBaseMode,
  canManage,
  assignments,
  subjects,
  periods,
  isFetchingAssignments,
  isStale = false,
  onAssign,
  isAssignPending,
  onDeleteRequest,
  onReassignRequest,
  onSubstitutionRequest,
  onOpenCloneDrawer,
}: AssignmentPanelProps) => {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<AssignFormValues>({ mode: 'onTouched', resolver: zodResolver(assignSchema), defaultValues: EMPTY_FORM })

  // Reiniciar el formulario al cambiar de curso
  const classroomId = classroom?.id
  useEffect(() => {
    reset(EMPTY_FORM)
  }, [classroomId, reset])

  if (!classroom) {
    return (
      <div className="border border-uecg-line bg-uecg-card">
        <SwissEmptyState icon={GraduationCap} title="Elige un curso" description="Verás sus materias, docentes y períodos por semana." />
      </div>
    )
  }

  const onSubmit = (formData: AssignFormValues) => {
    if (!canManage) return
    onAssign(formData)
    reset(EMPTY_FORM)
  }

  const taken = new Set(assignments.map((a) => a.subject.id))
  const available = subjects.filter((s) => !taken.has(s.id))
  const allAssigned = !isStale && subjects.length > 0 && available.length === 0

  return (
    <div className="flex flex-col gap-4">
      <section aria-label="Curso elegido" className="border border-uecg-line bg-uecg-card p-4 sm:p-5 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-xl font-black uppercase tracking-tight text-uecg-text leading-none">
                {GRADE_DISPLAY_MAP[classroom.grade] ?? classroom.grade} "{classroom.section}"
              </h2>
              <LevelBadge level={classroom.level} />
            </div>
            <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-uecg-gray">
              <li className="flex items-center gap-1.5">
                <UserRound className="w-3.5 h-3.5" aria-hidden="true" />
                Tutor: <strong className="text-uecg-text">{classroom.advisor?.fullName ?? 'sin asignar'}</strong>
              </li>
              {isFixedBaseMode && (
                <li className="flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                  Aula: <strong className="text-uecg-text">{classroom.baseRoom?.name ?? 'sin asignar'}</strong>
                </li>
              )}
              <li className="flex items-center gap-1.5">
                <Sun className="w-3.5 h-3.5" aria-hidden="true" />
                Turno: <strong className="text-uecg-text">{shiftLabel(classroom.shift)}</strong>
              </li>
            </ul>
          </div>
          {canManage && assignments.length > 0 && (
            <Button
              variant="secondary"
              onClick={() => onOpenCloneDrawer(assignments)}
              leftIcon={<Copy className="w-3.5 h-3.5" />}
              className="shrink-0"
              disabled={isStale}
            >
              Copiar a otros cursos
            </Button>
          )}
        </div>

        {canManage &&
          (allAssigned ? (
            <p className="mt-4 flex items-center gap-2 border-t border-uecg-line pt-4 text-xs font-bold text-uecg-success">
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" /> Todas las materias de este curso ya tienen docente.
            </p>
          ) : (
            <form
              onSubmit={handleSubmit(onSubmit)}
              aria-label="Asignar materia"
              className="mt-4 grid grid-cols-1 md:grid-cols-[1fr_1fr_auto] gap-3 items-start border-t border-uecg-line pt-4"
            >
              <div>
                <label htmlFor="assign-subject" className="label-swiss !text-micro !mb-1.5 block">Materia</label>
                <SwissFormSelect
                  id="assign-subject"
                  {...register('subjectId')}
                  options={available.map((s) => ({ value: s.id, label: s.name }))}
                  placeholder="Materia"
                  disabled={isAssignPending || isStale}
                  aria-invalid={!!errors.subjectId}
                />
                {errors.subjectId && <p className="mt-1 text-micro font-bold text-uecg-danger">{errors.subjectId.message}</p>}
              </div>
              <div>
                <label htmlFor="assign-teacher" className="label-swiss !text-micro !mb-1.5 block">Docente</label>
                <SwissFormSelect
                  id="assign-teacher"
                  {...register('teacherId')}
                  options={teachers.map((t) => ({ value: t.id, label: t.fullName }))}
                  placeholder="Docente"
                  disabled={isAssignPending || isStale}
                  aria-invalid={!!errors.teacherId}
                />
                {errors.teacherId && <p className="mt-1 text-micro font-bold text-uecg-danger">{errors.teacherId.message}</p>}
              </div>
              <Button
                variant="primary"
                type="submit"
                id="btn-link-teacher-assignment"
                data-tour="btn-link-teacher-assignment"
                loading={isAssignPending}
                loadingText="Asignando…"
                leftIcon={<Plus className="w-3.5 h-3.5" />}
                disabled={isStale}
                className="w-full md:w-auto md:mt-[22px] min-h-11"
              >
                Asignar
              </Button>
            </form>
          ))}
      </section>

      <AssignmentsTable
        assignments={assignments}
        isFetching={isFetchingAssignments}
        onDeleteRequest={onDeleteRequest}
        onReassignRequest={onReassignRequest}
        onSubstitutionRequest={onSubstitutionRequest}
        canManage={canManage}
        periods={periods}
      />
    </div>
  )
}

export default AssignmentPanel
