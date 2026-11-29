import { AlertTriangle, Trash2, BookMarked } from 'lucide-react'
import { Spinner, Button } from '@/shared/ui'

interface SubjectActionConfirmProps {
  subjectName?: string
  subjectLevel?: string
  onCancel: () => void
  onConfirm: () => void
  isSubmitting: boolean
}

export default function SubjectActionConfirm({
  subjectName,
  subjectLevel,
  onCancel,
  onConfirm,
  isSubmitting,
}: SubjectActionConfirmProps) {
  return (
    <div className="flex flex-col gap-4 animate-in fade-in zoom-in-95 duration-200">
      <div className="border border-red-200 bg-red-50 p-6 flex flex-col items-center text-center gap-3 shadow-sm">
        <AlertTriangle className="w-12 h-12 text-red-600 animate-bounce" />
        <div>
          <h3 className="text-sm font-black uppercase tracking-tight text-red-600">
            ADVERTENCIA DE SISTEMA
          </h3>
          <div className="mt-2 flex flex-col items-center justify-center border border-red-200 bg-white px-4 py-2.5 shadow-sm">
            <div className="flex items-center gap-2">
              <BookMarked className="w-3.5 h-3.5 text-red-700" />
              <span className="text-xs font-black text-red-900 uppercase tracking-widest">
                {subjectName}
              </span>
            </div>
            <span className="text-micro font-bold text-red-600 uppercase tracking-widest mt-0.5">
              {subjectLevel}
            </span>
          </div>
        </div>
        <p className="text-micro text-red-700/80 uppercase tracking-widest leading-relaxed mt-2">
          Si eliminas esta materia, afectará a la carga horaria de los docentes que la dictan actualmente.
          Esta acción no se puede deshacer y alterará los reportes de horario.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4">
        <Button variant="secondary" size="lg"
          onClick={onCancel}
          disabled={isSubmitting}
        >
          Cancelar
        </Button>
        <Button variant="danger" size="lg"
          onClick={onConfirm}
          disabled={isSubmitting}
        >
          {isSubmitting ? (
            <Spinner size="sm" label="" />
          ) : (
            <Trash2 className="w-3.5 h-3.5" />
          )}
          Eliminar Definitivo
        </Button>
      </div>
    </div>
  )
}
