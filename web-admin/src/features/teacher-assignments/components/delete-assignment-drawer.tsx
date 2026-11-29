import { Trash2, AlertTriangle } from 'lucide-react'
import { DrawerShell } from '@/shared/ui/drawer-shell'
import type { TeacherAssignment } from '../types/teacher-assignments.types'
import { Spinner, Button } from '@/shared/ui'

interface DeleteAssignmentDrawerProps {
  isOpen: boolean
  onClose: () => void
  assignment: TeacherAssignment | null
  onConfirm: (id: string) => void
  isSubmitting: boolean
}

export const DeleteAssignmentDrawer = ({
  isOpen,
  onClose,
  assignment,
  onConfirm,
  isSubmitting,
}: DeleteAssignmentDrawerProps) => {
  const handleDelete = () => {
    if (assignment?.id) {
      onConfirm(assignment.id)
    }
  }

  return (
    <DrawerShell
      isOpen={isOpen}
      onClose={onClose}
      title="Eliminar Asignación"
      kicker="Carga Horaria"
      icon="!"
      headerVariant="danger"
      isSubmitting={isSubmitting}
      maxWidth="max-w-md"
    >
      <div className="flex flex-col h-full">
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 custom-scrollbar">
          <div className="flex flex-col gap-4 animate-in fade-in zoom-in-95 duration-200">
            <div className="border border-red-200 dark:border-red-900/40 bg-red-50 dark:bg-red-950/20 p-6 flex flex-col items-center text-center gap-3 shadow-sm">
              <AlertTriangle className="w-12 h-12 text-red-600 dark:text-red-400" />
              <div>
                <h3 className="text-sm font-black uppercase tracking-tight text-red-600 dark:text-red-400">
                  ¿QUITAR DOCENTE?
                </h3>
                {assignment && (
                  <div className="mt-3 flex flex-col items-center justify-center border border-red-200 dark:border-red-900/40 bg-white dark:bg-uecg-card px-4 py-3 shadow-sm">
                    <span className="text-xs font-black text-red-900 dark:text-red-200 uppercase tracking-widest leading-none">
                      {assignment.teacher.fullName}
                    </span>
                    <span className="text-micro font-bold text-red-600 dark:text-red-400 uppercase tracking-widest mt-1.5 pt-1.5 border-t border-red-100 dark:border-red-900/40 w-full">
                      de {assignment.subject.name}
                    </span>
                  </div>
                )}
              </div>
              <p className="text-micro text-red-700/80 dark:text-red-300 uppercase tracking-widest leading-relaxed mt-2">
                Al quitar a este docente, la materia quedará sin profesor asignado en este curso.
              </p>
            </div>
          </div>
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
          <Button variant="danger" size="lg"
            onClick={handleDelete}
            disabled={isSubmitting} className="flex-1"
          >
            {isSubmitting ? (
              <Spinner size="sm" label="" />
            ) : (
              <Trash2 className="w-3.5 h-3.5" />
            )}
            Quitar Docente
          </Button>
        </div>
      </div>
    </DrawerShell>
  )
}

export default DeleteAssignmentDrawer
